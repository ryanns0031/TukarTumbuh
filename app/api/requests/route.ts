import { NextResponse } from "next/server";
import { z } from "zod";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { SinglyLinkedList } from "@/lib/dataStructures/singlyLinkedList";
import { canTransitionItem } from "@/lib/services/status";
import { enforceRateLimit } from "@/lib/rate-limit";

const createSchema = z.object({
  targetItemId: z.string().min(1),
  offeredItemId: z.string().min(1).optional(),
  offeredItemIds: z.array(z.string().min(1)).min(1).max(5).optional(),
  catatan: z.string().trim().max(1000).optional(),
});
export async function GET(request: Request) {
  const user = await currentUser(request);
  if (!user) return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  const kind = new URL(request.url).searchParams.get("jenis");
  const where = kind === "masuk" ? { ownerId: user.id } : { requesterId: user.id };
  const requests = await db().exchangeRequest.findMany({ where, include: { requester: { select: { id: true, nama: true } }, owner: { select: { id: true, nama: true } }, targetItem: { include: { images: true } }, details: { include: { offeredItem: { include: { images: true } } } } }, orderBy: { updatedAt: "desc" } });
  return NextResponse.json({ requests });
}

export async function POST(request: Request) {
  const user = await currentUser(request);
  if (!user) return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Data pengajuan tidak valid." }, { status: 400 }); }
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Barang target dan barang penawaran wajib dipilih." }, { status: 422 });
  const { targetItemId, offeredItemId, offeredItemIds, catatan } = parsed.data;
  const uniqueOfferedIds = [...new Set(offeredItemIds?.length ? offeredItemIds : offeredItemId ? [offeredItemId] : [])];
  if (!uniqueOfferedIds.length) return NextResponse.json({ error: "Pilih minimal satu barang penawaran." }, { status: 422 });
  if (uniqueOfferedIds.includes(targetItemId)) return NextResponse.json({ error: "Pilih dua barang yang berbeda." }, { status: 422 });
  try {
    const limit = await enforceRateLimit(request, "exchange-create", 8, 60 * 60_000, user.id);
    if (!limit.allowed) return NextResponse.json({ error: "Terlalu banyak pengajuan barter. Coba lagi nanti." }, { status: 429, headers: { "retry-after": String(limit.retryAfterSeconds) } });
    const created = await db().$transaction(async (tx) => {
      const [target, ...offeredRows] = await Promise.all([
        tx.item.findUnique({ where: { id: targetItemId } }),
        ...uniqueOfferedIds.map((id) => tx.item.findUnique({ where: { id } })),
      ]);
      const offeredItems = offeredRows.filter((item): item is NonNullable<typeof item> => item !== null);
      if (!target || target.status !== "TERSEDIA" || target.userId === user.id) throw new Error("BARANG_TARGET_TIDAK_TERSEDIA");
      const owner = await tx.user.findUnique({ where: { id: target.userId }, select: { aktif: true } });
      if (!owner?.aktif) throw new Error("PEMILIK_TIDAK_AKTIF");
      if (offeredItems.length !== uniqueOfferedIds.length || offeredItems.some((item) => !["TERSEDIA", "MENUNGGU_MODERASI"].includes(item.status) || item.userId !== user.id)) {
        throw new Error("BARANG_PENAWARAN_TIDAK_VALID");
      }
      if (!canTransitionItem(target.status, "DALAM_PROSES") || offeredItems.some((item) => !canTransitionItem(item.status, "DALAM_PROSES"))) {
        throw new Error("BARANG_BERUBAH");
      }
      const requestRecord = await tx.exchangeRequest.create({
        data: {
          requesterId: user.id,
          ownerId: target.userId,
          targetItemId,
          details: { create: uniqueOfferedIds.map((id) => ({ offeredItemId: id, catatan })) },
        },
      });
      const targetUpdate = await tx.item.updateMany({ where: { id: targetItemId, status: "TERSEDIA" }, data: { status: "DALAM_PROSES" } });
      const offeredUpdate = await tx.item.updateMany({ where: { id: { in: uniqueOfferedIds }, status: { in: ["TERSEDIA", "MENUNGGU_MODERASI"] }, userId: user.id }, data: { status: "DALAM_PROSES" } });
      if (targetUpdate.count !== 1 || offeredUpdate.count !== uniqueOfferedIds.length) throw new Error("BARANG_BERUBAH");
      await tx.notification.create({
        data: {
          userId: target.userId,
          jenis: "PENGAJUAN_MASUK",
          isi: uniqueOfferedIds.length > 1
            ? `Ada pengajuan barter bundel (${uniqueOfferedIds.length} barang) untuk “${target.nama}”.`
            : `Ada pengajuan barter baru untuk barang “${target.nama}”.`,
        },
      });
      return requestRecord;
    });
    // Build and traverse the linked offer list as the canonical editable list representation.
    const details = new SinglyLinkedList<{ offeredItemId: string; catatan?: string }>();
    for (const id of uniqueOfferedIds) details.insert({ offeredItemId: id, catatan });
    const detailRows = details.traversal();
    return NextResponse.json({ request: created, details: detailRows }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "PEMILIK_TIDAK_AKTIF") return NextResponse.json({ error: "Pemilik barang sedang tidak aktif di platform." }, { status: 409 });
    if (["BARANG_TARGET_TIDAK_TERSEDIA", "BARANG_PENAWARAN_TIDAK_VALID", "BARANG_BERUBAH"].includes(message)) return NextResponse.json({ error: "Barang target atau penawaran sudah tidak tersedia." }, { status: 409 });
    return NextResponse.json({ error: "Pengajuan belum dapat dibuat." }, { status: 500 });
  }
}
