import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { deleteUpload, saveUpload } from "@/lib/uploads";

type Context = { params: Promise<{ id: string }> };
export async function POST(request: Request, { params }: Context) {
  const user = await currentUser(request);
  if (!user) return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  const { id } = await params;
  let form: FormData;
  try { form = await request.formData(); } catch { return NextResponse.json({ error: "Data bukti pengiriman tidak dapat dibaca." }, { status: 400 }); }
  const nomorResi = String(form.get("nomorResi") ?? "").trim();
  const ekspedisi = String(form.get("ekspedisi") ?? "").trim();
  const file = form.get("bukti");
  if (nomorResi.length < 4 || nomorResi.length > 100 || ekspedisi.length < 2 || ekspedisi.length > 100 || !(file instanceof File)) return NextResponse.json({ error: "Nama ekspedisi, nomor resi, dan bukti pengiriman wajib diisi." }, { status: 422 });

  let path: string | undefined;
  let oldPath: string | null = null;
  try {
    path = await saveUpload(file, "proof");
    const result = await db().$transaction(async (tx) => {
      const record = await tx.exchangeRequest.findUnique({ where: { id }, include: { delivery: true } });
      if (!record || (record.ownerId !== user.id && record.requesterId !== user.id) || !record.delivery) throw new Error("PENGIRIMAN_TIDAK_DITEMUKAN");
      if (record.delivery.metode !== "PENGIRIMAN") throw new Error("METODE_BERBEDA");
      if (record.status !== "DIJADWALKAN" && record.status !== "DALAM_PENGIRIMAN") throw new Error("STATUS_TIDAK_VALID");
      oldPath = record.delivery.buktiPengirimanPath;
      const delivery = await tx.exchangeDelivery.update({ where: { exchangeRequestId: id }, data: { nomorResi, ekspedisi, buktiPengirimanPath: path } });
      if (record.status === "DIJADWALKAN") {
        const changed = await tx.exchangeRequest.updateMany({ where: { id, status: "DIJADWALKAN" }, data: { status: "DALAM_PENGIRIMAN" } });
        if (!changed.count) throw new Error("STATUS_BERUBAH");
      }
      const otherId = user.id === record.ownerId ? record.requesterId : record.ownerId;
      await tx.notification.create({ data: { userId: otherId, jenis: "PERUBAHAN_STATUS", isi: "Informasi pengiriman diperbarui. Periksa nama ekspedisi, nomor resi, dan bukti pada detail pertukaran." } });
      return { delivery, oldPath };
    });
    if (result.oldPath && result.oldPath !== path) await deleteUpload(result.oldPath).catch(() => undefined);
    return NextResponse.json({ delivery: result.delivery, status: "DALAM_PENGIRIMAN" });
  } catch (error) {
    if (path) await deleteUpload(path).catch(() => undefined);
    const code = error instanceof Error ? error.message : "";
    const messages: Record<string, string> = {
      PENGIRIMAN_TIDAK_DITEMUKAN: "Data pengiriman tidak ditemukan.",
      METODE_BERBEDA: "Pengajuan ini menggunakan COD.",
      STATUS_TIDAK_VALID: "Bukti pengiriman hanya dapat dicatat setelah metode disepakati.",
      STATUS_BERUBAH: "Status pengajuan baru saja berubah. Muat ulang halaman lalu coba lagi.",
    };
    const status = code === "PENGIRIMAN_TIDAK_DITEMUKAN" ? 404 : code === "STATUS_TIDAK_VALID" || code === "STATUS_BERUBAH" ? 409 : 422;
    return NextResponse.json({ error: messages[code] ?? (error instanceof Error ? error.message : "Bukti belum dapat disimpan.") }, { status });
  }
}
