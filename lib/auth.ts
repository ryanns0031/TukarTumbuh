import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { db } from "@/lib/prisma";
import { AUTH_COOKIE, verifyToken } from "@/lib/jwt";
export { createToken, AUTH_COOKIE, verifyToken } from "@/lib/jwt";

export async function sessionFromRequest(request: NextRequest | Request) {
  const cookie = request.headers.get("cookie")?.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${AUTH_COOKIE}=`));
  const token = cookie?.slice(AUTH_COOKIE.length + 1);
  try { return token ? await verifyToken(decodeURIComponent(token)) : null; } catch { return null; }
}

export async function currentUser(request: NextRequest | Request) {
  const session = await sessionFromRequest(request);
  if (!session) return null;
  const user = await db().user.findUnique({ where: { id: session.id }, select: { id: true, nama: true, email: true, role: true, aktif: true, authVersion: true } });
  return user?.aktif && user.authVersion === session.authVersion ? { ...user, sessionId: session.sessionId } : null;
}

export async function serverSession() {
  const jar = await cookies();
  const token = jar.get(AUTH_COOKIE)?.value;
  return token ? verifyToken(token) : null;
}
