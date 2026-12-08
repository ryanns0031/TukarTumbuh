import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { canTransitionItem, canTransitionRequest } from "@/lib/services/status";

type Context = { params: Promise<{ id: string }> };
export async function POST(request: Request, { params }: Context) {
  const user = await currentUser(request);
  if (!user) return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  const { id } = await params;
  const record = await db().exchangeRequest.findUnique({ where: { id }, include: { delivery: true, details: true, confirmations: true } });
  if (!record || (record.ownerId !== user.id && record.requesterId !== user.id)) return NextResponse.json({ error: "Pengajuan tidak ditemukan." }, { status: 404 });
  if (!["DIJADWALKAN", "DALAM_PENGIRIMAN", "MENUNGGU_KONFIRMASI"].includes(record.status) || !record.delivery) return NextResponse.json({ error: "Pengajuan belum siap dikonfirmasi." }, { status: 409 });
  if (record.delivery.metode === "PENGIRIMAN" && record.status === "DIJADWALKAN" && !record.delivery.buktiPengirimanPath) return NextResponse.json({ error: "Catat bukti pengiriman terlebih dahulu sebelum konfirmasi penerimaan." }, { status: 409 });
  if (record.confirmations.some((confirmation) => confirmation.userId === user.id)) return NextResponse.json({ error: "Anda sudah mengonfirmasi pertukaran ini." }, { status: 409 });
  let outcome: { completed: boolean; nextStatus: "MENUNGGU_KONFIRMASI" | "SELESAI" };
  try {
    outcome = await db().$transaction(async (tx) => {
      // updatedAt menjadi versi optimistis agar dua konfirmasi serentak tidak membaca hitungan yang sama.
      const claimedAt = new Date(Math.max(Date.now(), record.updatedAt.getTime() + 1));
      const claimed = await tx.exchangeRequest.updateMany({ where: { id, status: record.status, updatedAt: record.updatedAt }, data: { updatedAt: claimedAt } });
      if (claimed.count !== 1) throw new Error("KONFIRMASI_BERSAMA");
      await tx.exchangeConfirmation.create({ data: { exchangeRequestId: id, userId: user.id } });
      const confirmationCount = await tx.exchangeConfirmation.count({ where: { exchangeRequestId: id } });
      const completed = confirmationCount >= 2;
      const nextStatus = completed ? "SELESAI" as const : "MENUNGGU_KONFIRMASI" as const;
      if (!canTransitionRequest(record.status, nextStatus)) throw new Error("STATUS_KONFIRMASI_TIDAK_VALID");
      await tx.exchangeRequest.update({ where: { id }, data: { status: nextStatus } });
      if (completed) {
        const itemIds = [record.targetItemId, ...record.details.map((detail) => detail.offeredItemId)];
        for (const itemId of itemIds) if (!canTransitionItem("DALAM_PROSES", "BERHASIL_DITUKAR")) throw new Error(`Status barang ${itemId} tidak dapat diselesaikan.`);
        const completedItems = await tx.item.updateMany({ where: { id: { in: itemIds }, status: "DALAM_PROSES" }, data: { status: "BERHASIL_DITUKAR" } });
        if (completedItems.count !== new Set(itemIds).size) throw new Error("STATUS_BARANG_BERUBAH");
      }
      const otherId = user.id === record.ownerId ? record.requesterId : record.ownerId;
      await tx.notification.create({ data: { userId: otherId, jenis: "PERUBAHAN_STATUS", isi: completed ? "Pertukaran selesai. Anda dapat memberi ulasan." : "Satu pihak telah mengonfirmasi barang diterima dan diperiksa." } });
      return { completed, nextStatus };
    });
  } catch (error) {
    if (error instanceof Error && (error.message === "KONFIRMASI_BERSAMA" || error.message.includes("Unique constraint"))) return NextResponse.json({ error: "Status baru saja berubah. Muat ulang, lalu konfirmasi kembali bila pertukaran belum selesai." }, { status: 409 });
    return NextResponse.json({ error: "Konfirmasi belum dapat disimpan. Coba kembali." }, { status: 503 });
  }
  return NextResponse.json({ berhasil: true, status: outcome.nextStatus, menungguKonfirmasiPihakLain: !outcome.completed });
}
