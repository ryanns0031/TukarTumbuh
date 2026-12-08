import { NextResponse } from "next/server";
import { z } from "zod";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/prisma";

const regionSchema = z.object({ jenis: z.literal("wilayah"), nama: z.string().trim().min(2).max(100), tingkat: z.enum(["PROVINSI", "KOTA_KABUPATEN", "KECAMATAN", "KELURAHAN"]), parentId: z.string().min(1).nullable().optional() });
const edgeSchema = z.object({ jenis: z.literal("tetangga"), fromId: z.string().min(1), toId: z.string().min(1) });
export async function GET(request: Request) {
  const user = await currentUser(request);
  if (!user || user.role !== "ADMIN") return NextResponse.json({ error: "Akses admin diperlukan." }, { status: 403 });
  const [regions, edges] = await Promise.all([db().region.findMany({ include: { parent: { select: { nama: true } } }, orderBy: [{ tingkat: "asc" }, { nama: "asc" }] }), db().kecamatanEdge.findMany({ include: { from: { select: { id: true, nama: true } }, to: { select: { id: true, nama: true } } } })]);
  return NextResponse.json({ regions, edges });
}
export async function POST(request: Request) {
  const user = await currentUser(request);
  if (!user || user.role !== "ADMIN") return NextResponse.json({ error: "Akses admin diperlukan." }, { status: 403 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Data wilayah tidak valid." }, { status: 400 }); }
  const region = regionSchema.safeParse(body);
  if (region.success) {
    const expectedParent = { PROVINSI: null, KOTA_KABUPATEN: "PROVINSI", KECAMATAN: "KOTA_KABUPATEN", KELURAHAN: "KECAMATAN" }[region.data.tingkat];
    if (expectedParent === null && region.data.parentId) return NextResponse.json({ error: "Provinsi tidak memiliki wilayah induk." }, { status: 422 });
    if (expectedParent !== null) {
      const parent = region.data.parentId ? await db().region.findUnique({ where: { id: region.data.parentId } }) : null;
      if (!parent || parent.tingkat !== expectedParent) return NextResponse.json({ error: "Tingkat wilayah induk tidak sesuai." }, { status: 422 });
    }
    const parentId = region.data.parentId ?? null;
    const duplicate = await db().region.findFirst({ where: { nama: region.data.nama, tingkat: region.data.tingkat, parentId }, select: { id: true } });
    if (duplicate) return NextResponse.json({ error: "Wilayah dengan nama tersebut sudah ada pada induk yang dipilih." }, { status: 409 });
    try {
      const created = await db().$transaction(async (tx) => {
        const next = await tx.region.create({ data: { nama: region.data.nama, tingkat: region.data.tingkat, parentId } });
        await tx.adminLog.create({ data: { adminId: user.id, aksi: "Tambah wilayah", target: `Region:${next.id}` } });
        return next;
      });
      return NextResponse.json({ region: created }, { status: 201 });
    } catch { return NextResponse.json({ error: "Wilayah belum dapat ditambahkan. Periksa kemungkinan nama ganda." }, { status: 409 }); }
  }
  const edge = edgeSchema.safeParse(body);
  if (!edge.success || edge.data.fromId === edge.data.toId) return NextResponse.json({ error: "Data kecamatan bertetangga tidak valid." }, { status: 422 });
  const [from, to] = await Promise.all([db().region.findUnique({ where: { id: edge.data.fromId } }), db().region.findUnique({ where: { id: edge.data.toId } })]);
  if (!from || !to || from.tingkat !== "KECAMATAN" || to.tingkat !== "KECAMATAN" || from.parentId !== to.parentId) return NextResponse.json({ error: "Pilih dua kecamatan yang berada dalam kota/kabupaten yang sama." }, { status: 422 });
  const connection = await db().$transaction(async (tx) => {
    const next = await tx.kecamatanEdge.upsert({ where: { fromId_toId: { fromId: from.id, toId: to.id } }, create: { fromId: from.id, toId: to.id }, update: {} });
    await tx.adminLog.create({ data: { adminId: user.id, aksi: "Atur kecamatan bertetangga", target: `KecamatanEdge:${next.id}` } });
    return next;
  });
  return NextResponse.json({ edge: connection }, { status: 201 });
}
