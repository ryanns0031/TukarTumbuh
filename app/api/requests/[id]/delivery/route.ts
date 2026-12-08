import { NextResponse } from "next/server";
import { z } from "zod";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { canTransitionRequest } from "@/lib/services/status";

type Context = { params: Promise<{ id: string }> };
const codSchema = z.object({ metode: z.literal("COD"), lokasiCod: z.string().trim().min(4).max(300), tanggalCod: z.iso.datetime(), waktuCod: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/) });
const shippingSchema = z.object({ metode: z.literal("PENGIRIMAN"), alamatTujuan: z.string().trim().min(8).max(500), ongkirDisepakati: z.number().int().min(0).max(2_000_000) });

export async function PATCH(request: Request, { params }: Context) {
  const user = await currentUser(request);
  if (!user) return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  const { id } = await params;
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Rincian metode pertukaran belum valid." }, { status: 400 }); }
  const parsedCod = codSchema.safeParse(body);
  const parsed = parsedCod.success ? parsedCod : shippingSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Rincian metode pertukaran belum valid." }, { status: 422 });
  const choice = parsed.data;
  if (choice.metode === "COD" && new Date(choice.tanggalCod) < new Date()) return NextResponse.json({ error: "Jadwal COD harus di masa mendatang." }, { status: 422 });
  try {
    const result = await db().$transaction(async (tx) => {
      const record = await tx.exchangeRequest.findUnique({ where: { id }, include: { delivery: true } });
      if (!record || (record.ownerId !== user.id && record.requesterId !== user.id)) throw new Error("PENGAJUAN_TIDAK_DITEMUKAN");
      if (record.status !== "DITERIMA" && record.status !== "DIJADWALKAN") throw new Error("STATUS_TIDAK_VALID");
      const requester = record.requesterId === user.id;
      const existing = record.delivery;
      const data = {
        exchangeRequestId: id,
        metode: choice.metode,
        ...(choice.metode === "COD" ? { lokasiCod: choice.lokasiCod, tanggalCod: new Date(choice.tanggalCod), waktuCod: choice.waktuCod } : { alamatTujuan: choice.alamatTujuan, ongkirDisepakati: choice.ongkirDisepakati }),
        ...(requester ? { pilihanPemohon: choice.metode } : { pilihanPemilik: choice.metode }),
      };
      const delivery = await tx.exchangeDelivery.upsert({
        where: { exchangeRequestId: id },
        create: data,
        update: requester ? { pilihanPemohon: choice.metode } : { pilihanPemilik: choice.metode },
      });
      const matching = delivery.metode === choice.metode && (choice.metode === "COD"
        ? delivery.lokasiCod === choice.lokasiCod && delivery.tanggalCod?.toISOString() === new Date(choice.tanggalCod).toISOString() && delivery.waktuCod === choice.waktuCod
        : delivery.alamatTujuan === choice.alamatTujuan && delivery.ongkirDisepakati === choice.ongkirDisepakati);
      if (!matching) throw new Error("RINCIAN_BERBEDA");
      const agreed = !!delivery.pilihanPemohon && !!delivery.pilihanPemilik;
      if (agreed && record.status !== "DIJADWALKAN") {
        if (!canTransitionRequest(record.status, "DIJADWALKAN")) throw new Error("TRANSISI_STATUS_GAGAL");
        const changed = await tx.exchangeRequest.updateMany({ where: { id, status: record.status }, data: { status: "DIJADWALKAN" } });
        if (!changed.count) throw new Error("STATUS_BERUBAH");
      }
      const otherId = requester ? record.ownerId : record.requesterId;
      await tx.notification.create({ data: { userId: otherId, jenis: "PERUBAHAN_STATUS", isi: agreed ? "Kedua pihak menyepakati metode pertukaran. Silakan lanjutkan pertukaran." : "Pilihan metode pertukaran tercatat. Tinjau rincian dan berikan persetujuan Anda." } });
      return { delivery, agreed, status: agreed ? "DIJADWALKAN" as const : record.status };
    });
    return NextResponse.json({ delivery: result.delivery, disepakatiKeduaPihak: result.agreed, status: result.status });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    const errors: Record<string, string> = {
      PENGAJUAN_TIDAK_DITEMUKAN: "Pengajuan tidak ditemukan.",
      STATUS_TIDAK_VALID: "Metode hanya dapat dipilih setelah pengajuan diterima.",
      RINCIAN_BERBEDA: "Kedua pihak harus menyepakati metode dan rincian yang sama. Bicarakan perubahan melalui chat.",
      TRANSISI_STATUS_GAGAL: "Status pertukaran belum dapat dijadwalkan.",
      STATUS_BERUBAH: "Status pertukaran baru saja berubah. Muat ulang halaman lalu coba lagi.",
    };
    const status = code === "PENGAJUAN_TIDAK_DITEMUKAN" ? 404 : code === "STATUS_TIDAK_VALID" || code === "RINCIAN_BERBEDA" || code === "STATUS_BERUBAH" ? 409 : 422;
    return NextResponse.json({ error: errors[code] ?? "Pilihan metode belum dapat disimpan." }, { status });
  }
}
