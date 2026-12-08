import { SignJWT, jwtVerify } from "jose";

export const AUTH_COOKIE = "tt_session";
const encoder = new TextEncoder();
function secret() {
  const value = process.env.JWT_SECRET;
  if (!value || value.length < 32) throw new Error("JWT_SECRET harus berisi minimal 32 karakter.");
  return encoder.encode(value);
}
export async function createToken(user: { id: string; role: "USER" | "ADMIN"; nama: string; authVersion?: number }) {
  return new SignJWT({ role: user.role, nama: user.nama, authVersion: user.authVersion ?? 0 }).setProtectedHeader({ alg: "HS256" }).setSubject(user.id).setJti(crypto.randomUUID()).setIssuedAt().setExpirationTime("7d").sign(secret());
}
export async function verifyToken(token: string) {
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"] });
    if (!payload.sub || !payload.jti || (payload.role !== "USER" && payload.role !== "ADMIN")) return null;
    return { id: payload.sub, sessionId: payload.jti, role: payload.role, nama: String(payload.nama ?? ""), authVersion: typeof payload.authVersion === "number" ? payload.authVersion : 0 } as const;
  } catch { return null; }
}
