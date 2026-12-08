import { NextResponse } from "next/server";
import { z } from "zod";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { moderationQueue } from "@/lib/services/queues";
import { recordAction } from "@/lib/services/history";
import { canTransitionItem } from "@/lib/services/status";

async function admin(request: Request) { const user = await currentUser(request); return user?.role === "ADMIN" ? user : null; }
export async function GET(request: Request) {
  const user = await admin(request);
  if (!user) return NextResponse.json({ error: "Akses admin diperlukan." }, { status: 403 });
  const queue = await moderationQueue();
  const oldest = queue.peek();
  return NextResponse.json({ oldestFirst: true, jumlahMenunggu: queue.size, itemTertua: oldest, antrean: Array.from({ length: queue.size }, () => queue.dequeue()) });
}
const moderationSchema = z.object({
  keputusan: z.enum(["setujui", "tolak"]),
  alasanPenolakan: z.string().trim().max(1000).optional(),
  nilaiGuna: z.number().int().min(1).max(5).optional(),
});
export async function PATCH(request: Request) {
  const user = await admin(request);
  if (!user) return NextResponse.json({ error: "Akses admin diperlukan." }, { status: 403 });
  const parsed = moderationSchema.safeParse(await request.json());
  if (!parsed.success || (parsed.data.keputusan === "tolak" && !parsed.data.alasanPenolakan)) return NextResponse.json({ error: "Keputusan dan alasan penolakan wajib diisi." }, { status: 422 });
  const oldest = (await moderationQueue()).dequeue();
  if (!oldest) return NextResponse.json({ error: "Tidak ada barang yang menunggu moderasi." }, { status: 404 });
  const status = parsed.data.keputusan === "setujui" ? "TERSEDIA" : "DITOLAK";
  if (!canTransitionItem(oldest.status, status)) return NextResponse.json({ error: "Transisi status barang tidak valid." }, { status: 409 });
  try {
    await db().$transaction(async (tx) => {
      const changed = await tx.item.updateMany({
        where: { id: oldest.id, status: "MENUNGGU_MODERASI" },
        data: {
          status,
          alasanPenolakan: parsed.data.alasanPenolakan ?? null,
          ...(status === "TERSEDIA" && parsed.data.nilaiGuna ? { nilaiGuna: parsed.data.nilaiGuna } : {}),
        },
      });
      if (!changed.count) throw new Error("BARANG_SUDAH_DIPROSES");
      await tx.adminLog.create({ data: { adminId: user.id, aksi: `Moderasi ${parsed.data.keputusan}`, target: `Item:${oldest.id}` } });
      await tx.notification.create({ data: { userId: oldest.userId, jenis: "PERUBAHAN_STATUS", isi: status === "TERSEDIA" ? `Barang “${oldest.nama}” disetujui dan tampil di katalog.` : `Barang “${oldest.nama}” ditolak: ${parsed.data.alasanPenolakan}` } });
    });
  } catch (error) {
    if (error instanceof Error && error.message === "BARANG_SUDAH_DIPROSES") return NextResponse.json({ error: "Barang sudah diproses oleh admin lain." }, { status: 409 });
    return NextResponse.json({ error: "Keputusan moderasi belum dapat disimpan." }, { status: 503 });
  }
  await recordAction(user.sessionId, user.id, { kind: "moderation", id: oldest.id, previous: "MENUNGGU_MODERASI", next: status });
  return NextResponse.json({ itemId: oldest.id, status, diprosesDariAntrean: true });
}
