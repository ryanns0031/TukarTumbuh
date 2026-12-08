import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { codRoute } from "@/lib/services/region-graph";

type Context = { params: Promise<{ id: string }> };
export async function GET(request: Request, { params }: Context) {
  const user = await currentUser(request);
  if (!user) return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  const { id } = await params;
  const record = await db().exchangeRequest.findUnique({ where: { id }, include: { targetItem: { select: { kecamatan: true, kecamatanId: true } }, details: { include: { offeredItem: { select: { kecamatan: true, kecamatanId: true } } } } } });
  if (!record || (record.requesterId !== user.id && record.ownerId !== user.id)) return NextResponse.json({ error: "Pengajuan tidak ditemukan." }, { status: 404 });
  if (!record.details.length) return NextResponse.json({ error: "Barang penawaran tidak ditemukan." }, { status: 404 });
  const from = record.details[0].offeredItem.kecamatan;
  const to = record.targetItem.kecamatan;
  const fromId = record.details[0].offeredItem.kecamatanId;
  const toId = record.targetItem.kecamatanId;
  const pathIds = fromId && toId ? await codRoute(fromId, toId) : null;
  const names = pathIds?.length ? await db().region.findMany({ where: { id: { in: pathIds } }, select: { id: true, nama: true } }) : [];
  const nameById = new Map(names.map((region) => [region.id, region.nama]));
  const path = pathIds?.every((regionId) => nameById.has(regionId)) ? pathIds.map((regionId) => nameById.get(regionId)!) : null;
  return NextResponse.json({ from, to, path, steps: path ? path.length - 1 : null, pesan: path ? "Rute dengan langkah wilayah paling sedikit ditemukan." : "Rute belum tersedia. Lengkapi pilihan kecamatan dari daftar wilayah agar jalur COD dapat dihitung." });
}
