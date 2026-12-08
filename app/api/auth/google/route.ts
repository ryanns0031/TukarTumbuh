import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { hash } from "bcryptjs";
import { createRemoteJWKSet, jwtVerify, type JWTPayload } from "jose";
import { z } from "zod";
import { db } from "@/lib/prisma";
import { AUTH_COOKIE, createToken } from "@/lib/auth";
import { enforceRateLimit } from "@/lib/rate-limit";

const inputSchema = z.object({ idToken: z.string().min(40).max(5000) });
const firebaseKeys = createRemoteJWKSet(new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"));

export async function POST(request: Request) {
  try {
    const limit = await enforceRateLimit(request, "google-login", 10, 15 * 60_000);
    if (!limit.allowed) return NextResponse.json({ error: "Terlalu banyak percobaan login. Coba lagi beberapa menit." }, { status: 429, headers: { "retry-after": String(limit.retryAfterSeconds) } });
  } catch { return NextResponse.json({ error: "Layanan masuk belum dapat dihubungi. Coba lagi sebentar." }, { status: 503 }); }
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Permintaan login Google tidak valid." }, { status: 400 }); }
  const parsed = inputSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Token Google tidak valid." }, { status: 422 });

  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  if (!projectId) return NextResponse.json({ error: "Konfigurasi Firebase belum lengkap di server." }, { status: 503 });

  let payload: JWTPayload;
  try {
    ({ payload } = await jwtVerify(parsed.data.idToken, firebaseKeys, {
      algorithms: ["RS256"],
      audience: projectId,
      issuer: `https://securetoken.google.com/${projectId}`,
    }));
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error ? String(error.code) : "";
    if (code.startsWith("ERR_JWKS") || error instanceof TypeError) {
      return NextResponse.json({ error: "Layanan verifikasi Google sedang terganggu. Coba lagi sebentar." }, { status: 503 });
    }
    return NextResponse.json({ error: "Token Google tidak valid atau sudah kedaluwarsa. Coba masuk kembali." }, { status: 401 });
  }

  const provider = (payload.firebase as { sign_in_provider?: string } | undefined)?.sign_in_provider;
  const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
  if (!payload.sub || !email || payload.email_verified !== true || provider !== "google.com") {
    return NextResponse.json({ error: "Akun Google belum terverifikasi." }, { status: 401 });
  }

  let user;
  try {
    user = await db().user.upsert({
      where: { email },
      update: {},
      create: {
        email,
        nama: typeof payload.name === "string" && payload.name.trim() ? payload.name.trim().slice(0, 80) : email.split("@")[0],
        passwordHash: await hash(randomBytes(32).toString("hex"), 12),
      },
      select: { id: true, nama: true, role: true, aktif: true, authVersion: true },
    });
  } catch {
    return NextResponse.json({ error: "Akun Google terverifikasi, tetapi data akun belum dapat diakses. Periksa koneksi database lalu coba kembali." }, { status: 503 });
  }
  if (!user.aktif) return NextResponse.json({ error: "Akun ini sedang dinonaktifkan." }, { status: 403 });

  try {
    const response = NextResponse.json({ user: { id: user.id, nama: user.nama, role: user.role } });
    response.cookies.set(AUTH_COOKIE, await createToken(user), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge: 60 * 60 * 24 * 7 });
    return response;
  } catch {
    return NextResponse.json({ error: "Sesi login belum dapat dibuat. Periksa konfigurasi JWT server." }, { status: 503 });
  }
}
