import { NextResponse } from "next/server";
import type { Prisma } from "@/app/generated/prisma/client";
import { db } from "@/lib/prisma";
import { currentUser } from "@/lib/auth";
import { itemSchema } from "@/lib/validation";
import { deleteUpload, saveUpload, UploadStorageError } from "@/lib/uploads";
import { nearbyDistricts } from "@/lib/services/region-graph";
import { categoryTree, categoryDescendantIds } from "@/lib/services/category-tree";
import { suggestValueTier } from "@/lib/services/value-matching";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const q = url.searchParams.get("q")?.trim();
  const condition = url.searchParams.get("kondisi");
  const categoryId = url.searchParams.get("kategori");
  const districtId = url.searchParams.get("kecamatanId");
  const district = url.searchParams.get("kecamatan")?.trim();
  const radiusValue = Number(url.searchParams.get("radius") ?? 0);
  const radius = Number.isInteger(radiusValue) ? Math.max(0, Math.min(radiusValue, 10)) : 0;
  const limitValue = Number(url.searchParams.get("limit") ?? 24);
  const limit = Number.isInteger(limitValue) ? Math.max(1, Math.min(limitValue, 48)) : 24;
  const cursor = url.searchParams.get("cursor");
  const and: Prisma.ItemWhereInput[] = [];
  if (q) and.push({ OR: [{ nama: { contains: q, mode: "insensitive" } }, { deskripsi: { contains: q, mode: "insensitive" } }] });
  if (condition && ["BARU", "SEPERTI_BARU", "BAIK", "CUKUP_LAYAK"].includes(condition)) and.push({ kondisi: condition as "BARU" | "SEPERTI_BARU" | "BAIK" | "CUKUP_LAYAK" });
  if (categoryId) and.push({ categoryId: { in: categoryDescendantIds(await categoryTree(), categoryId) } });
  let locationCursor: { distance: number; id: string } | null = null;
  const distanceGroups = new Map<number, string[]>();
  if (districtId) {
    const origin = await db().region.findUnique({ where: { id: districtId }, select: { id: true, nama: true, tingkat: true } });
    if (!origin || origin.tingkat !== "KECAMATAN") return NextResponse.json({ error: "Pilihan kecamatan tidak valid." }, { status: 422 });
    for (const { node, distance } of await nearbyDistricts(origin.id, radius)) {
      distanceGroups.set(distance, [...(distanceGroups.get(distance) ?? []), node]);
    }
    if (cursor) {
      try {
        const decoded = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8")) as { distance?: unknown; id?: unknown };
        if (!Number.isInteger(decoded.distance) || typeof decoded.id !== "string" || !distanceGroups.has(decoded.distance as number)) throw new Error("invalid cursor");
        locationCursor = { distance: decoded.distance as number, id: decoded.id };
      } catch { return NextResponse.json({ error: "Kursor lokasi tidak valid. Muat ulang hasil pencarian." }, { status: 400 }); }
    }
  } else if (district) {
    and.push({ kecamatan: { equals: district, mode: "insensitive" } });
  }
  const where: Prisma.ItemWhereInput = { status: "TERSEDIA", ...(and.length ? { AND: and } : {}) };
  const include: Prisma.ItemInclude = { images: { take: 1, orderBy: { id: "asc" } }, category: true, user: { select: { id: true, nama: true } } };
  const orderBy: Prisma.ItemOrderByWithRelationInput[] = [{ createdAt: "desc" }, { id: "desc" }];
  if (districtId) {
    const rows: Array<{ item: Prisma.ItemGetPayload<{ include: typeof include }>; distance: number }> = [];
    const startDistance = locationCursor?.distance ?? 0;
    if (locationCursor) {
      const ids = distanceGroups.get(locationCursor.distance) ?? [];
      const found = await db().item.findFirst({ where: { AND: [...and, { id: locationCursor.id, status: "TERSEDIA", kecamatanId: { in: ids } }] }, select: { id: true } });
      if (!found) return NextResponse.json({ error: "Halaman katalog sudah berubah. Muat ulang hasil pencarian." }, { status: 400 });
    }
    for (const [distance, ids] of [...distanceGroups.entries()].sort(([a], [b]) => a - b)) {
      if (distance < startDistance) continue;
      const remaining = limit + 1 - rows.length;
      if (remaining <= 0) break;
      const fetched = await db().item.findMany({ where: { AND: [...and, { status: "TERSEDIA", kecamatanId: { in: ids } }] }, include, orderBy, ...(locationCursor?.distance === distance ? { cursor: { id: locationCursor.id }, skip: 1 } : {}), take: remaining });
      rows.push(...fetched.map((item) => ({ item, distance })));
    }
    const hasMore = rows.length > limit;
    const page = rows.slice(0, limit);
    const last = page.at(-1);
    const nextCursor = hasMore && last ? Buffer.from(JSON.stringify({ distance: last.distance, id: last.item.id })).toString("base64url") : null;
    return NextResponse.json({ items: page.map(({ item }) => item), nextCursor, hasMore });
  }
  if (cursor) {
    const cursorExists = await db().item.findFirst({ where: { AND: [...and, { id: cursor, status: "TERSEDIA" }] }, select: { id: true } });
    if (!cursorExists) return NextResponse.json({ error: "Halaman katalog sudah berubah. Muat ulang hasil pencarian." }, { status: 400 });
  }
  const fetched = await db().item.findMany({ where, include, orderBy, ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}), take: limit + 1 });
  const hasMore = fetched.length > limit;
  const items = fetched.slice(0, limit);
  const nextCursor = hasMore ? items.at(-1)?.id ?? null : null;
  return NextResponse.json({ items, nextCursor, hasMore });
}

export async function POST(request: Request) {
  let user: Awaited<ReturnType<typeof currentUser>>;
  try { user = await currentUser(request); }
  catch { return NextResponse.json({ error: "Database belum dapat dihubungi. Coba lagi setelah koneksi database pulih." }, { status: 503 }); }
  if (!user) return NextResponse.json({ error: "Silakan masuk untuk menambahkan barang." }, { status: 401 });
  let form: FormData;
  try { form = await request.formData(); }
  catch { return NextResponse.json({ error: "Data barang atau foto tidak dapat dibaca. Periksa ukuran berkas lalu coba lagi." }, { status: 400 }); }
  const parsed = itemSchema.safeParse(Object.fromEntries([...form.entries()].filter(([key]) => key !== "foto")));
  if (!parsed.success) return NextResponse.json({ error: "Periksa kembali data barang dan persetujuan ketentuan.", details: parsed.error.flatten() }, { status: 422 });
  const photos = form.getAll("foto").filter((value): value is File => value instanceof File && value.size > 0);
  if (!photos.length || photos.length > 5) return NextResponse.json({ error: "Unggah 1 sampai 5 foto barang." }, { status: 422 });
  const paths: string[] = [];
  try {
    const category = await db().category.findUnique({ where: { id: parsed.data.categoryId } });
    if (!category) return NextResponse.json({ error: "Kategori tidak ditemukan. Muat ulang halaman dan pilih kategori yang tersedia." }, { status: 422 });
    if (parsed.data.kecamatanId) {
      const region = await db().region.findUnique({ where: { id: parsed.data.kecamatanId }, select: { id: true, nama: true, tingkat: true } });
      if (!region || region.tingkat !== "KECAMATAN" || region.nama !== parsed.data.kecamatan) return NextResponse.json({ error: "Kecamatan yang dipilih tidak sesuai dengan lokasi barang." }, { status: 422 });
    }
    for (const photo of photos) paths.push(await saveUpload(photo, "image"));
    const nilaiGuna = parsed.data.nilaiGuna ?? suggestValueTier(category.nama, parsed.data.kondisi);
    const item = await db().item.create({ data: { nama: parsed.data.nama, categoryId: parsed.data.categoryId, deskripsi: parsed.data.deskripsi, kondisi: parsed.data.kondisi, status: "TERSEDIA", nilaiGuna, kecamatan: parsed.data.kecamatan, kecamatanId: parsed.data.kecamatanId, provinsi: parsed.data.provinsi, kota: parsed.data.kota, barangDiinginkan: parsed.data.barangDiinginkan, userId: user.id, images: { create: paths.map((path) => ({ path })) } }, include: { images: true } });
    return NextResponse.json({ item }, { status: 201 });
  } catch (error) {
    await Promise.all(paths.map((path) => deleteUpload(path).catch(() => undefined)));
    const message = error instanceof Error ? error.message : "";
    if (error instanceof UploadStorageError) {
      return NextResponse.json({ error: message }, { status: 503 });
    }
    if (message.includes("Ukuran berkas") || message.includes("Tipe berkas")) {
      return NextResponse.json({ error: message }, { status: 422 });
    }
    return NextResponse.json({ error: "Data barang gagal dicatat ke database. Periksa koneksi database dan coba lagi." }, { status: 503 });
  }
}
