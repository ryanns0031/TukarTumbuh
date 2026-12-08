import { NextResponse } from "next/server";
import { z } from "zod";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { reportQueue } from "@/lib/services/queues";

export async function GET(request: Request) {
  const user = await currentUser(request);
  if (!user || user.role !== "ADMIN") return NextResponse.json({ error: "Akses admin diperlukan." }, { status: 403 });
  const queue = await reportQueue();
  const antrean: NonNullable<ReturnType<typeof queue.dequeue>>[] = [];
  while (!queue.isEmpty()) {
    const report = queue.dequeue();
    if (report) antrean.push(report);
  }
  const tindakLanjut = await db().report.findMany({ where: { status: "DITINDAKLANJUTI" }, include: { pelapor: { select: { nama: true } } }, orderBy: { updatedAt: "asc" } });
  const selesai = await db().report.findMany({ where: { status: { in: ["SELESAI", "DITOLAK"] } }, include: { pelapor: { select: { nama: true } } }, orderBy: { updatedAt: "desc" }, take: 100 });
  const reports = [...antrean, ...tindakLanjut, ...selesai];
  const [userTargets, itemTargets] = await Promise.all([
    db().user.findMany({ where: { id: { in: reports.filter((report) => report.targetType === "USER").map((report) => report.targetId) } }, select: { id: true, nama: true, aktif: true, profile: { select: { kecamatan: true } } } }),
    db().item.findMany({ where: { id: { in: reports.filter((report) => report.targetType === "ITEM").map((report) => report.targetId) } }, select: { id: true, nama: true, status: true, kecamatan: true, category: { select: { nama: true } }, images: { take: 1, select: { path: true } } } }),
  ]);
  const usersById = new Map(userTargets.map((target) => [target.id, target]));
  const itemsById = new Map(itemTargets.map((target) => [target.id, target]));
  return NextResponse.json({ oldestFirst: true, antrean: reports.map((report) => ({ ...report, target: report.targetType === "USER" ? usersById.get(report.targetId) ?? null : itemsById.get(report.targetId) ?? null })) });
}
export async function PATCH(request: Request) {
  const user = await currentUser(request);
  if (!user || user.role !== "ADMIN") return NextResponse.json({ error: "Akses admin diperlukan." }, { status: 403 });
  const parsed = z.object({ id: z.string().min(1), status: z.enum(["DITINDAKLANJUTI", "SELESAI", "DITOLAK"]), catatanAdmin: z.string().trim().min(5).max(1000) }).safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Status dan catatan keputusan wajib diisi." }, { status: 422 });
  const existing = await db().report.findUnique({ where: { id: parsed.data.id }, select: { status: true, pelaporId: true } });
  if (!existing) return NextResponse.json({ error: "Laporan tidak ditemukan." }, { status: 404 });
  const allowed = existing.status === "MENUNGGU"
    ? ["DITINDAKLANJUTI", "SELESAI", "DITOLAK"]
    : existing.status === "DITINDAKLANJUTI" ? ["SELESAI", "DITOLAK"] : [];
  if (!allowed.includes(parsed.data.status)) return NextResponse.json({ error: "Tahap laporan ini sudah selesai atau perpindahan status tidak valid." }, { status: 409 });
  let report;
  try {
    report = await db().$transaction(async (tx) => {
      const changed = await tx.report.updateMany({ where: { id: parsed.data.id, status: existing.status }, data: { status: parsed.data.status, catatanAdmin: parsed.data.catatanAdmin } });
      if (!changed.count) throw new Error("LAPORAN_BERUBAH");
      await tx.adminLog.create({ data: { adminId: user.id, aksi: `Tindak lanjuti laporan: ${parsed.data.status}`, target: `Report:${parsed.data.id}` } });
      await tx.notification.create({ data: { userId: existing.pelaporId, jenis: "PERUBAHAN_STATUS", isi: `Laporan Anda diperbarui menjadi ${parsed.data.status.toLowerCase().replaceAll("_", " ")}.` } });
      return tx.report.findUniqueOrThrow({ where: { id: parsed.data.id } });
    });
  } catch (error) {
    if (error instanceof Error && error.message === "LAPORAN_BERUBAH") return NextResponse.json({ error: "Laporan baru saja diproses admin lain. Muat ulang antrean." }, { status: 409 });
    throw error;
  }
  return NextResponse.json({ report });
}
