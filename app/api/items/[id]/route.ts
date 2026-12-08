import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/prisma";
import { currentUser } from "@/lib/auth";
import { recordAction } from "@/lib/services/history";
import { canTransitionItem } from "@/lib/services/status";
import { deleteUpload, saveUpload } from "@/lib/uploads";
import { nearbyDistricts } from "@/lib/services/region-graph";
import { computeValueMatch } from "@/lib/services/value-matching";

type Context = { params: Promise<{ id: string }> };
export async function GET(request: Request, { params }: Context) {
  const { id } = await params;
  const item = await db().item.findUnique({ where: { id }, include: { images: true, category: true, user: { select: { id: true, nama: true } } } });
  if (!item || item.status !== "TERSEDIA") return NextResponse.json({ error: "Barang tidak ditemukan." }, { status: 404 });

  const viewer = await currentUser(request).catch(() => null);
  const [ownerReviews, completedExchanges, ownerProfile, wishlistCount, viewerWishlist, candidates] = await Promise.all([
    db().review.aggregate({ where: { revieweeId: item.userId }, _avg: { rating: true }, _count: { id: true } }),
    db().exchangeRequest.count({ where: { status: "SELESAI", OR: [{ ownerId: item.userId }, { requesterId: item.userId }] } }),
    db().userProfile.findUnique({ where: { userId: item.userId }, select: { kecamatan: true, kota: true } }),
    db().wishlist.count({ where: { itemId: item.id } }),
    viewer ? db().wishlist.findUnique({ where: { userId_itemId: { userId: viewer.id, itemId: item.id } }, select: { id: true } }) : Promise.resolve(null),
    db().item.findMany({
      where: { status: "TERSEDIA", id: { not: item.id }, userId: { not: item.userId } },
      include: { images: true, category: true, user: { select: { id: true, nama: true } } },
      orderBy: { createdAt: "desc" },
      take: 48,
    }),
  ]);

  const distanceMap = new Map<string, number>();
  if (item.kecamatanId) {
    for (const entry of await nearbyDistricts(item.kecamatanId, 4).catch(() => [])) {
      distanceMap.set(entry.node, entry.distance);
    }
  }

  const recommendations = candidates
    .map((candidate) => {
      const bfsDistance = candidate.kecamatanId && distanceMap.has(candidate.kecamatanId) ? distanceMap.get(candidate.kecamatanId)! : null;
      const match = computeValueMatch(item, candidate, bfsDistance);
      return { item: candidate, match };
    })
    .sort((a, b) => b.match.score - a.match.score || a.match.tierDiff - b.match.tierDiff)
    .slice(0, 6);

  const avgRating = ownerReviews._avg.rating !== null ? Number(ownerReviews._avg.rating.toFixed(1)) : null;
  const reviewCount = ownerReviews._count.id;
  const badges: string[] = [];
  if (ownerProfile?.kecamatan) badges.push("Domisili Lengkap");
  if ((completedExchanges >= 2 && (avgRating === null || avgRating >= 4.5)) || (reviewCount >= 1 && (avgRating ?? 0) >= 4.5)) {
    badges.push("Penukar Andal");
  }
  if (completedExchanges >= 5) badges.push("Pejuang Sirkular");

  return NextResponse.json({
    item,
    wishlisted: !!viewerWishlist,
    wishlistCount,
    ownerReputation: {
      averageRating: avgRating,
      reviewCount,
      completedExchanges,
      hasCompleteProfile: !!ownerProfile?.kecamatan,
      badges,
    },
    recommendations,
  });
}

const updateSchema = z.object({ nama: z.string().trim().min(3).max(100).optional(), categoryId: z.string().min(1).optional(), deskripsi: z.string().trim().min(20).max(3000).optional(), barangDiinginkan: z.string().trim().min(3).max(300).optional(), kondisi: z.enum(["BARU", "SEPERTI_BARU", "BAIK", "CUKUP_LAYAK"]).optional(), nilaiGuna: z.preprocess((value) => (value === "" || value === undefined || value === null ? undefined : Number(value)), z.number().int().min(1).max(5).optional()), kecamatan: z.string().trim().min(2).max(80).optional(), provinsi: z.string().trim().min(2).max(80).optional(), kota: z.string().trim().min(2).max(80).optional(), kecamatanId: z.preprocess((value) => value === "" ? null : value, z.string().min(1).nullable().optional()), action: z.enum(["edit", "nonaktifkan", "aktifkan"]).default("edit") });
export async function PATCH(request: Request, { params }: Context) {
  const user = await currentUser(request);
  if (!user) return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  const { id } = await params;
  let body: Record<string, FormDataEntryValue | string>;
  let photos: File[] = [];
  try {
    if (request.headers.get("content-type")?.includes("multipart/form-data")) {
      const form = await request.formData();
      body = Object.fromEntries([...form.entries()].filter(([key]) => key !== "foto")) as Record<string, FormDataEntryValue | string>;
      photos = form.getAll("foto").filter((value): value is File => value instanceof File && value.size > 0);
      if (photos.length > 5) return NextResponse.json({ error: "Pilih paling banyak 5 foto." }, { status: 422 });
    } else body = await request.json();
  } catch { return NextResponse.json({ error: "Data barang tidak valid." }, { status: 422 }); }
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Data barang tidak valid." }, { status: 422 });
  const item = await db().item.findUnique({ where: { id }, include: { images: true } });
  if (!item || item.userId !== user.id) return NextResponse.json({ error: "Barang tidak ditemukan atau bukan milik Anda." }, { status: 404 });
  if (parsed.data.action === "nonaktifkan" || parsed.data.action === "aktifkan") {
    const target = parsed.data.action === "nonaktifkan" ? "DINONAKTIFKAN" : "TERSEDIA";
    if (parsed.data.action === "aktifkan" && item.status !== "DINONAKTIFKAN") return NextResponse.json({ error: "Barang yang ditolak harus diperbaiki sebelum dikirim kembali." }, { status: 409 });
    const previous = item.status;
    const allowed = canTransitionItem(item.status, target);
    if (!allowed) return NextResponse.json({ error: "Status barang saat ini tidak dapat diubah." }, { status: 409 });
    await db().item.update({ where: { id }, data: { status: target, ...(target === "TERSEDIA" ? { alasanPenolakan: null } : {}) } });
    if (previous === "TERSEDIA" || previous === "DINONAKTIFKAN") await recordAction(user.sessionId, user.id, { kind: "item", id, previous, next: target as "TERSEDIA" | "DINONAKTIFKAN" });
    return NextResponse.json({ berhasil: true, status: target });
  }
  const resubmitting = item.status === "DITOLAK";
  if (item.status !== "TERSEDIA" && item.status !== "MENUNGGU_MODERASI" && !resubmitting) return NextResponse.json({ error: "Barang dalam proses barter tidak dapat diedit." }, { status: 409 });
  if (resubmitting && !canTransitionItem(item.status, "MENUNGGU_MODERASI")) return NextResponse.json({ error: "Barang ini belum dapat dikirim ulang untuk moderasi." }, { status: 409 });
  const data = { nama: parsed.data.nama, categoryId: parsed.data.categoryId, deskripsi: parsed.data.deskripsi, barangDiinginkan: parsed.data.barangDiinginkan, kondisi: parsed.data.kondisi, nilaiGuna: parsed.data.nilaiGuna, kecamatan: parsed.data.kecamatan, kecamatanId: parsed.data.kecamatanId, provinsi: parsed.data.provinsi, kota: parsed.data.kota };
  const paths: string[] = [];
  try {
    if (parsed.data.categoryId && !await db().category.findUnique({ where: { id: parsed.data.categoryId }, select: { id: true } })) return NextResponse.json({ error: "Kategori barang tidak ditemukan." }, { status: 422 });
    if (parsed.data.kecamatanId) {
      const region = await db().region.findUnique({ where: { id: parsed.data.kecamatanId }, select: { nama: true, tingkat: true } });
      if (!region || region.tingkat !== "KECAMATAN" || region.nama !== parsed.data.kecamatan) return NextResponse.json({ error: "Kecamatan yang dipilih tidak sesuai dengan lokasi barang." }, { status: 422 });
    }
    for (const photo of photos) paths.push(await saveUpload(photo, "image"));
    const updated = await db().$transaction(async (tx) => {
      return tx.item.update({ where: { id }, data: { ...data, ...(paths.length ? { images: { deleteMany: {}, create: paths.map((path) => ({ path })) } } : {}), ...(resubmitting ? { status: "MENUNGGU_MODERASI", alasanPenolakan: null } : {}) }, include: { images: true } });
    });
    if (paths.length) await Promise.all(item.images.map((image) => deleteUpload(image.path).catch(() => undefined)));
    return NextResponse.json({ item: updated, dikirimUlang: resubmitting });
  } catch (error) { await Promise.all(paths.map((path) => deleteUpload(path).catch(() => undefined))); return NextResponse.json({ error: error instanceof Error ? error.message : "Barang tidak dapat diperbarui." }, { status: 422 }); }
}

export async function DELETE(request: Request, { params }: Context) {
  const user = await currentUser(request);
  if (!user) return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  const { id } = await params;
  const item = await db().item.findUnique({
    where: { id },
    include: { images: true, _count: { select: { targetedBy: true, offeredIn: true } } },
  });
  if (!item || item.userId !== user.id) {
    return NextResponse.json({ error: "Barang tidak ditemukan atau bukan milik Anda." }, { status: 404 });
  }
  if (item.status === "DALAM_PROSES" || item.status === "BERHASIL_DITUKAR") {
    return NextResponse.json({ error: "Barang yang sedang atau sudah dipertukarkan tidak dapat dihapus." }, { status: 409 });
  }
  if (item._count.targetedBy > 0 || item._count.offeredIn > 0) {
    return NextResponse.json({ error: "Barang yang sudah memiliki riwayat pengajuan tukar tidak dapat dihapus. Gunakan tombol Nonaktifkan." }, { status: 409 });
  }
  try {
    await db().item.delete({ where: { id } });
    await Promise.all(item.images.map((image) => deleteUpload(image.path).catch(() => undefined)));
    return NextResponse.json({ berhasil: true });
  } catch {
    return NextResponse.json({ error: "Barang tidak dapat dihapus saat ini. Coba lagi nanti." }, { status: 500 });
  }
}
