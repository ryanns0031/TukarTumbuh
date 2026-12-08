import { NextResponse, type NextRequest } from "next/server";
import { AUTH_COOKIE, verifyToken } from "@/lib/jwt";

export async function proxy(request: NextRequest) {
  const token = request.cookies.get(AUTH_COOKIE)?.value;
  const session = token ? await verifyToken(token) : null;
  const adminArea = request.nextUrl.pathname.startsWith("/admin");
  if (!session) return NextResponse.redirect(new URL("/masuk", request.url));
  if (adminArea && session.role !== "ADMIN") return NextResponse.redirect(new URL("/beranda", request.url));
  return NextResponse.next();
}

export const config = { matcher: ["/beranda/:path*", "/profil/:path*", "/barang-saya/:path*", "/barang/tambah", "/pengajuan/:path*", "/pertukaran/:path*", "/chat/:path*", "/riwayat/:path*", "/statistik/:path*", "/notifikasi/:path*", "/laporkan/:path*", "/admin/:path*"] };
