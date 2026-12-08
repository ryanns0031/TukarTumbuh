import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { hash } from "bcryptjs";
import { z } from "zod";
import { db } from "@/lib/prisma";
import { enforceRateLimit } from "@/lib/rate-limit";

const schema = z.object({ token: z.string().min(32).max(200), password: z.string().min(8).max(100) });
function hashToken(value: string) { return createHash("sha256").update(value).digest("hex"); }

export async function POST(request: Request) {
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Tautan dan kata sandi belum valid." }, { status: 400 }); }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Kata sandi baru minimal 8 karakter." }, { status: 422 });
  try {
    const limit = await enforceRateLimit(request, "reset-password", 10, 15 * 60_000);
    if (!limit.allowed) return NextResponse.json({ error: "Terlalu banyak percobaan. Coba lagi beberapa menit." }, { status: 429, headers: { "retry-after": String(limit.retryAfterSeconds) } });
    const tokenHash = hashToken(parsed.data.token);
    const token = await db().passwordResetToken.findFirst({ where: { tokenHash, usedAt: null, expiresAt: { gt: new Date() }, user: { aktif: true } }, select: { id: true, userId: true } });
    if (!token) return NextResponse.json({ error: "Tautan sudah kedaluwarsa atau pernah digunakan. Minta tautan baru." }, { status: 400 });
    const passwordHash = await hash(parsed.data.password, 12);
    const now = new Date();
    await db().$transaction(async (tx) => {
      const claimed = await tx.passwordResetToken.updateMany({ where: { id: token.id, tokenHash, usedAt: null, expiresAt: { gt: now } }, data: { usedAt: now } });
      if (!claimed.count) throw new Error("TOKEN_SUDAH_DIPAKAI");
      await tx.user.update({ where: { id: token.userId }, data: { passwordHash, authVersion: { increment: 1 } } });
      await tx.passwordResetToken.updateMany({ where: { userId: token.userId, id: { not: token.id }, usedAt: null }, data: { usedAt: now } });
    });
    return NextResponse.json({ berhasil: true, message: "Kata sandi berhasil diubah. Silakan masuk kembali." });
  } catch (error) {
    if (error instanceof Error && error.message === "TOKEN_SUDAH_DIPAKAI") return NextResponse.json({ error: "Tautan sudah digunakan. Minta tautan baru jika diperlukan." }, { status: 409 });
    return NextResponse.json({ error: "Kata sandi belum dapat diperbarui. Coba lagi sebentar." }, { status: 503 });
  }
}
