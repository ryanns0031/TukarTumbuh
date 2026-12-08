import { NextResponse } from "next/server";
import { z } from "zod";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { assertRequestTransition } from "@/lib/services/status";
import { recordAction } from "@/lib/services/history";
import { canTransitionItem } from "@/lib/services/status";

type Context = { params: Promise<{ id: string }> };
const decisionSchema = z.object({ action: z.enum(["terima", "tolak", "negosiasi", "batalkan"]) });
export async function GET(request: Request, { params }: Context) {
  const user = await currentUser(request);
  if (!user) return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  const { id } = await params;
  const record = await db().exchangeRequest.findUnique({ where: { id }, include: { requester: { select: { id: true, nama: true, profile: { select: { kecamatan: true } } } }, owner: { select: { id: true, nama: true, profile: { select: { kecamatan: true } } } }, targetItem: { include: { images: true } }, details: { include: { offeredItem: { include: { images: true } } } }, messages: { orderBy: { createdAt: "asc" }, include: { sender: { select: { id: true, nama: true } } } }, delivery: true, confirmations: true, reviews: { select: { reviewerId: true, revieweeId: true, rating: true, ulasan: true } } } });
  if (!record || (record.ownerId !== user.id && record.requesterId !== user.id)) return NextResponse.json({ error: "Pengajuan tidak ditemukan." }, { status: 404 });
  const isActive = !["DITOLAK", "DIBATALKAN", "SELESAI"].includes(record.status);
  const shippingVisible = record.status === "DITERIMA" || record.status === "DIJADWALKAN" || record.status === "DALAM_PENGIRIMAN" || record.status === "MENUNGGU_KONFIRMASI";
  const safeDelivery = record.delivery ? {
    ...record.delivery,
    alamatTujuan: isActive && shippingVisible ? record.delivery.alamatTujuan : null,
    buktiPengirimanPath: isActive ? record.delivery.buktiPengirimanPath : null,
    nomorResi: isActive ? record.delivery.nomorResi : null,
    ekspedisi: isActive ? record.delivery.ekspedisi : null,
  } : null;
  return NextResponse.json({ request: { ...record, owner: { ...record.owner, profile: isActive ? record.owner.profile : null }, requester: { ...record.requester, profile: isActive ? record.requester.profile : null }, delivery: safeDelivery } });
}

export async function PATCH(request: Request, { params }: Context) {
  const user = await currentUser(request);
  if (!user) return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  const { id } = await params;
  const parsed = decisionSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Tindakan tidak valid." }, { status: 422 });
  const record = await db().exchangeRequest.findUnique({ where: { id }, include: { details: true } });
  if (!record || (record.ownerId !== user.id && record.requesterId !== user.id)) return NextResponse.json({ error: "Pengajuan tidak ditemukan." }, { status: 404 });
  if ((parsed.data.action === "terima" || parsed.data.action === "tolak" || parsed.data.action === "negosiasi") && record.ownerId !== user.id) return NextResponse.json({ error: "Hanya pemilik barang target yang dapat menjawab pengajuan." }, { status: 403 });
  if (parsed.data.action === "batalkan" && record.status !== "MENUNGGU" && record.status !== "NEGOSIASI" && record.status !== "DITERIMA" && record.status !== "DIJADWALKAN") return NextResponse.json({ error: "Pengajuan ini tidak dapat dibatalkan pada tahap sekarang. Pertukaran yang sudah dikirim harus diselesaikan melalui konfirmasi." }, { status: 409 });
  const next = ({ terima: "DITERIMA", tolak: "DITOLAK", negosiasi: "NEGOSIASI", batalkan: "DIBATALKAN" } as const)[parsed.data.action];
  try { assertRequestTransition(record.status, next); } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Transisi tidak valid." }, { status: 409 }); }
  try { await db().$transaction(async (tx) => {
    const changedRequest = await tx.exchangeRequest.updateMany({ where: { id, status: record.status, updatedAt: record.updatedAt }, data: { status: next } });
    if (!changedRequest.count) throw new Error("PENGAJUAN_BERUBAH");
    if (next === "DITOLAK" || next === "DIBATALKAN") {
      const ids = [...new Set([record.targetItemId, ...record.details.map((detail) => detail.offeredItemId)])];
      for (const itemId of ids) if (!canTransitionItem("DALAM_PROSES", "TERSEDIA")) throw new Error(`Status barang ${itemId} tidak dapat dikembalikan.`);
      const released = await tx.item.updateMany({ where: { id: { in: ids }, status: "DALAM_PROSES" }, data: { status: "TERSEDIA" } });
      if (released.count !== ids.length) throw new Error("BARANG_BERUBAH");
    }
    const otherId = user.id === record.ownerId ? record.requesterId : record.ownerId;
    await tx.notification.create({ data: { userId: otherId, jenis: "PERUBAHAN_STATUS", isi: `Status pengajuan barter berubah menjadi ${next.toLowerCase().replaceAll("_", " ")}.` } });
  }); } catch (error) {
    if (error instanceof Error && (error.message === "PENGAJUAN_BERUBAH" || error.message === "BARANG_BERUBAH")) return NextResponse.json({ error: "Status pengajuan atau barang baru saja berubah. Muat ulang halaman lalu coba lagi." }, { status: 409 });
    return NextResponse.json({ error: "Perubahan pengajuan belum dapat disimpan." }, { status: 503 });
  }
  if (next === "NEGOSIASI" || next === "DITERIMA") await recordAction(user.sessionId, user.id, { kind: "request", id, previous: record.status === "NEGOSIASI" ? "NEGOSIASI" : "MENUNGGU", next });
  return NextResponse.json({ berhasil: true, status: next });
}
