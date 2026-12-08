import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/prisma";
import { emailIsConfigured, sendPasswordResetEmail } from "@/lib/email";
import { enforceRateLimit } from "@/lib/rate-limit";

const schema = z.object({ email: z.email().transform((value) => value.toLowerCase()) });
const genericMessage = "Jika email tersebut terdaftar, instruksi pengaturan ulang akan dikirim.";
function hashToken(value: string) { return createHash("sha256").update(value).digest("hex"); }

export async function POST(request: Request) {
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Alamat email belum valid." }, { status: 400 }); }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Masukkan alamat email yang valid." }, { status: 422 });
  try {
    const limit = await enforceRateLimit(request, "forgot-password", 4, 60 * 60_000, parsed.data.email);
    if (!limit.allowed) return NextResponse.json({ error: "Terlalu banyak permintaan. Coba lagi satu jam lagi." }, { status: 429, headers: { "retry-after": String(limit.retryAfterSeconds) } });
    if (!emailIsConfigured() && process.env.NODE_ENV === "production") return NextResponse.json({ error: "Pemulihan kata sandi belum aktif karena layanan email belum dikonfigurasi." }, { status: 503 });
    const user = await db().user.findUnique({ where: { email: parsed.data.email }, select: { id: true, nama: true, aktif: true } });
    if (!user || !user.aktif) return NextResponse.json({ message: genericMessage });
    const rawToken = randomBytes(32).toString("base64url");
    const tokenHash = hashToken(rawToken);
    const expiresAt = new Date(Date.now() + 60 * 60_000);
    await db().$transaction([
      db().passwordResetToken.updateMany({ where: { userId: user.id, usedAt: null }, data: { usedAt: new Date() } }),
      db().passwordResetToken.create({ data: { userId: user.id, tokenHash, expiresAt } }),
    ]);
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin;
    const resetUrl = new URL("/atur-ulang-kata-sandi", baseUrl);
    resetUrl.searchParams.set("token", rawToken);
    if (!emailIsConfigured()) {
      return NextResponse.json({ message: "Layanan email belum diatur. Tautan lokal sementara tersedia untuk pengembangan.", resetUrl: resetUrl.toString() });
    }
    try { await sendPasswordResetEmail(parsed.data.email, user.nama, resetUrl.toString()); }
    catch {
      await db().passwordResetToken.updateMany({ where: { tokenHash, usedAt: null }, data: { usedAt: new Date() } });
      return NextResponse.json({ message: genericMessage });
    }
    return NextResponse.json({ message: genericMessage });
  } catch { return NextResponse.json({ error: "Permintaan belum dapat diproses. Coba lagi sebentar." }, { status: 503 }); }
}
