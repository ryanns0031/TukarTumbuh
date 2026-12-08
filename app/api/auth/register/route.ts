import { NextResponse } from "next/server";
import { hash } from "bcryptjs";
import { registerSchema } from "@/lib/validation";
import { jsonError } from "@/lib/http";
import { db } from "@/lib/prisma";
import { createToken, AUTH_COOKIE } from "@/lib/auth";
import { enforceRateLimit } from "@/lib/rate-limit";

export async function POST(request: Request) {
  try {
    const ipLimit = await enforceRateLimit(request, "register-ip", 10, 15 * 60_000);
    if (!ipLimit.allowed) return NextResponse.json({ error: "Terlalu banyak percobaan daftar. Coba lagi beberapa menit." }, { status: 429, headers: { "retry-after": String(ipLimit.retryAfterSeconds) } });
    const parsed = registerSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Data pendaftaran belum lengkap atau tidak valid.", details: parsed.error.flatten() }, { status: 422 });
    const input = parsed.data;
    const emailLimit = await enforceRateLimit(request, "register-email", 4, 60 * 60_000, input.email);
    if (!emailLimit.allowed) return NextResponse.json({ error: "Terlalu banyak percobaan untuk alamat email ini. Coba lagi nanti." }, { status: 429, headers: { "retry-after": String(emailLimit.retryAfterSeconds) } });
    if (await db().user.findUnique({ where: { email: input.email } })) return jsonError("Email sudah terdaftar.", 409);
    const user = await db().user.create({
      data: { nama: input.nama, email: input.email, passwordHash: await hash(input.password, 12) },
      select: { id: true, nama: true, role: true, authVersion: true },
    });
    const response = NextResponse.json({ user }, { status: 201 });
    response.cookies.set(AUTH_COOKIE, await createToken(user), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge: 60 * 60 * 24 * 7 });
    return response;
  } catch { return jsonError("Pendaftaran belum dapat diproses. Periksa koneksi database lalu coba lagi.", 503); }
}
