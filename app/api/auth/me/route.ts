import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/prisma";

export async function GET(request: Request) {
  const user = await currentUser(request);
  if (!user) return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  const profile = await db().userProfile.findUnique({ where: { userId: user.id }, select: { provinsi: true, kota: true, kecamatan: true, kecamatanId: true, kelurahan: true, nomorKontak: true } });
  return NextResponse.json({ user: { id: user.id, nama: user.nama, email: user.email, role: user.role }, profile });
}
