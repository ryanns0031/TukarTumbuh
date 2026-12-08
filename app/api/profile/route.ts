import { NextResponse } from "next/server";
import { z } from "zod";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/prisma";

const profileSchema = z.object({ nama: z.string().trim().min(2).max(80), provinsi: z.string().trim().min(2).max(80), kota: z.string().trim().min(2).max(80), kecamatan: z.string().trim().min(2).max(80), kecamatanId: z.preprocess((value) => value === "" ? null : value, z.string().min(1).nullable().optional()), kelurahan: z.string().trim().min(2).max(80), nomorKontak: z.string().trim().max(30).optional() });
export async function PATCH(request: Request) {
  const user = await currentUser(request);
  if (!user) return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  const parsed = profileSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Data profil tidak valid." }, { status: 422 });
  const { nama, ...profile } = parsed.data;
  if (profile.kecamatanId) {
    const region = await db().region.findUnique({ where: { id: profile.kecamatanId }, select: { id: true, nama: true, tingkat: true } });
    if (!region || region.tingkat !== "KECAMATAN" || region.nama !== profile.kecamatan) return NextResponse.json({ error: "Kecamatan yang dipilih tidak sesuai dengan domisili." }, { status: 422 });
  }
  const result = await db().$transaction([
    db().user.update({ where: { id: user.id }, data: { nama } }),
    db().userProfile.upsert({ where: { userId: user.id }, create: { userId: user.id, ...profile }, update: profile }),
  ]);
  return NextResponse.json({ berhasil: true, user: { id: result[0].id, nama: result[0].nama }, profile: result[1] });
}
