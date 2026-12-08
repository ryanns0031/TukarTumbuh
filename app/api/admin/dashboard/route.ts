import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/prisma";

export async function GET(request: Request) {
  const user = await currentUser(request);
  if (!user) return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  if (user.role !== "ADMIN") return NextResponse.json({ error: "Akses admin diperlukan." }, { status: 403 });
  const [pengguna, barangAktif, barterSelesai, menungguModerasi, laporanMenunggu, log] = await Promise.all([
    db().user.count(), db().item.count({ where: { status: "TERSEDIA" } }), db().exchangeRequest.count({ where: { status: "SELESAI" } }),
    db().item.count({ where: { status: "MENUNGGU_MODERASI" } }), db().report.count({ where: { status: "MENUNGGU" } }),
    db().adminLog.findMany({ take: 12, orderBy: { createdAt: "desc" }, include: { admin: { select: { nama: true } } } }),
  ]);
  return NextResponse.json({ ringkasan: { pengguna, barangAktif, barterSelesai, menungguModerasi, laporanMenunggu }, log });
}
