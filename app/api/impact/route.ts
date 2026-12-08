import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/prisma";

export async function GET(request: Request) {
  const user = await currentUser(request);
  if (!user) return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  const items = await db().item.findMany({ where: { userId: user.id, status: "BERHASIL_DITUKAR" }, select: { id: true, nama: true, updatedAt: true }, orderBy: { updatedAt: "desc" } });
  const byMonth = new Map<string, number>();
  for (const item of items) {
    const key = new Intl.DateTimeFormat("id-ID", { month: "short", year: "2-digit" }).format(item.updatedAt);
    byMonth.set(key, (byMonth.get(key) ?? 0) + 1);
  }
  return NextResponse.json({ jumlahBarangDigunakanKembali: items.length, perBulan: [...byMonth].map(([bulan, jumlah]) => ({ bulan, jumlah })), riwayat: items });
}
