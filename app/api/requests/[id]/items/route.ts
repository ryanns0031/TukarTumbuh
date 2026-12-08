import { NextResponse } from "next/server";
import { z } from "zod";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { SinglyLinkedList } from "@/lib/dataStructures/singlyLinkedList";

type Context = { params: Promise<{ id: string }> };
const updateSchema = z.object({ action: z.enum(["tambah", "hapus"]), offeredItemId: z.string().min(1), catatan: z.string().trim().max(1000).optional() });

export async function PATCH(request: Request, { params }: Context) {
  const user = await currentUser(request);
  if (!user) return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  const { id } = await params;
  let input: unknown;
  try { input = await request.json(); } catch { return NextResponse.json({ error: "Data penawaran tidak valid." }, { status: 400 }); }
  const parsed = updateSchema.safeParse(input);
  if (!parsed.success) return NextResponse.json({ error: "Perubahan daftar penawaran tidak valid." }, { status: 422 });

  try {
    const details = await db().$transaction(async (tx) => {
      const record = await tx.exchangeRequest.findUnique({ where: { id }, include: { details: true } });
      if (!record || record.requesterId !== user.id) throw new Error("PENGAJUAN_TIDAK_DITEMUKAN");
      if (!["MENUNGGU", "NEGOSIASI"].includes(record.status)) throw new Error("PENGAJUAN_TIDAK_DAPAT_DIEDIT");
      const list = new SinglyLinkedList<(typeof record.details)[number]>();
      record.details.forEach((detail) => list.insert(detail));
      if (parsed.data.action === "tambah") {
        if (list.search((entry) => entry.offeredItemId === parsed.data.offeredItemId)) throw new Error("BARANG_SUDAH_DITAWARKAN");
        const item = await tx.item.findUnique({ where: { id: parsed.data.offeredItemId } });
        if (!item || item.userId !== user.id || item.status !== "TERSEDIA") throw new Error("BARANG_PENAWARAN_TIDAK_TERSEDIA");
        const changed = await tx.item.updateMany({ where: { id: item.id, userId: user.id, status: "TERSEDIA" }, data: { status: "DALAM_PROSES" } });
        if (!changed.count) throw new Error("BARANG_BERUBAH");
        await tx.exchangeDetail.create({ data: { exchangeRequestId: id, offeredItemId: item.id, catatan: parsed.data.catatan } });
      } else {
        const removed = list.delete((entry) => entry.offeredItemId === parsed.data.offeredItemId);
        if (!removed) throw new Error("BARANG_TIDAK_ADA_DALAM_PENAWARAN");
        if (!list.size) throw new Error("PENAWARAN_MINIMAL_SATU_BARANG");
        const released = await tx.item.updateMany({ where: { id: removed.offeredItemId, userId: user.id, status: "DALAM_PROSES" }, data: { status: "TERSEDIA" } });
        if (!released.count) throw new Error("STATUS_BARANG_BERUBAH");
        await tx.exchangeDetail.delete({ where: { id: removed.id } });
      }
      const latest = await tx.exchangeRequest.findUniqueOrThrow({ where: { id }, select: { ownerId: true } });
      await tx.notification.create({ data: { userId: latest.ownerId, jenis: "PERUBAHAN_STATUS", isi: "Daftar barang penawaran dalam pengajuan barter diperbarui." } });
      return tx.exchangeDetail.findMany({ where: { exchangeRequestId: id }, include: { offeredItem: true } });
    });
    return NextResponse.json({ details });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    const messages: Record<string, string> = {
      PENGAJUAN_TIDAK_DITEMUKAN: "Pengajuan tidak ditemukan.",
      PENGAJUAN_TIDAK_DAPAT_DIEDIT: "Daftar barang hanya dapat diubah sebelum pengajuan disetujui.",
      BARANG_SUDAH_DITAWARKAN: "Barang itu sudah ada dalam penawaran.",
      BARANG_PENAWARAN_TIDAK_TERSEDIA: "Barang penawaran harus tersedia dan milik Anda.",
      BARANG_BERUBAH: "Status barang berubah. Muat ulang pengajuan lalu coba lagi.",
      BARANG_TIDAK_ADA_DALAM_PENAWARAN: "Barang tidak ada di daftar penawaran.",
      PENAWARAN_MINIMAL_SATU_BARANG: "Penawaran harus menyisakan minimal satu barang.",
      STATUS_BARANG_BERUBAH: "Status barang berubah. Muat ulang pengajuan lalu coba lagi.",
    };
    const status = code === "PENGAJUAN_TIDAK_DITEMUKAN" ? 404 : code.includes("DAPAT_DIEDIT") || code.includes("BERUBAH") ? 409 : 422;
    return NextResponse.json({ error: messages[code] ?? "Daftar penawaran belum dapat diperbarui." }, { status });
  }
}
