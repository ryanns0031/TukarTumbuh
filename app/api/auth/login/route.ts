import { NextResponse } from "next/server";
import { compare } from "bcryptjs";
import { loginSchema } from "@/lib/validation";
import { db } from "@/lib/prisma";
import { createToken, AUTH_COOKIE } from "@/lib/auth";
import { enforceRateLimit } from "@/lib/rate-limit";

export async function POST(request: Request) {
  try {
    const parsed = loginSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Email atau kata sandi tidak valid." }, { status: 422 });
    const limit = await enforceRateLimit(request, "login", 8, 15 * 60_000, parsed.data.email);
    if (!limit.allowed) return NextResponse.json({ error: "Terlalu banyak percobaan masuk. Coba lagi beberapa menit." }, { status: 429, headers: { "retry-after": String(limit.retryAfterSeconds) } });
    let user;
    try { user = await db().user.findUnique({ where: { email: parsed.data.email } }); }
    catch { return NextResponse.json({ error: "Data akun belum dapat diakses. Periksa koneksi database lalu coba kembali." }, { status: 503 }); }
    if (!user || !user.aktif || !(await compare(parsed.data.password, user.passwordHash))) return NextResponse.json({ error: "Email atau kata sandi salah." }, { status: 401 });
    try {
      const response = NextResponse.json({ user: { id: user.id, nama: user.nama, role: user.role } });
      response.cookies.set(AUTH_COOKIE, await createToken(user), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge: 60 * 60 * 24 * 7 });
      return response;
    } catch { return NextResponse.json({ error: "Sesi login belum dapat dibuat. Periksa konfigurasi JWT server." }, { status: 503 }); }
  } catch { return NextResponse.json({ error: "Layanan masuk belum dapat diproses. Coba lagi sebentar." }, { status: 503 }); }
}
