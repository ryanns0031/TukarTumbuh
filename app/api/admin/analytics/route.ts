import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/prisma";

export async function GET(request: Request) {
  const user = await currentUser(request);
  if (!user || user.role !== "ADMIN") return NextResponse.json({ error: "Akses admin diperlukan." }, { status: 403 });
  const now = new Date();
  const firstMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1));
  const [users, items, completed] = await Promise.all([
    db().user.findMany({ where: { createdAt: { gte: firstMonth } }, select: { createdAt: true } }),
    db().item.findMany({ where: { createdAt: { gte: firstMonth } }, select: { createdAt: true } }),
    db().exchangeRequest.findMany({ where: { status: "SELESAI", updatedAt: { gte: firstMonth } }, select: { updatedAt: true } }),
  ]);
  const monthKey = (date: Date) => `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
  const byMonth = new Map<string, { key: string; label: string; penggunaBaru: number; barangDiunggah: number; pertukaranSelesai: number }>();
  for (let offset = 0; offset < 6; offset++) {
    const month = new Date(Date.UTC(firstMonth.getUTCFullYear(), firstMonth.getUTCMonth() + offset, 1));
    byMonth.set(monthKey(month), { key: monthKey(month), label: new Intl.DateTimeFormat("id-ID", { month: "short", timeZone: "UTC" }).format(month), penggunaBaru: 0, barangDiunggah: 0, pertukaranSelesai: 0 });
  }
  for (const userRow of users) { const row = byMonth.get(monthKey(userRow.createdAt)); if (row) row.penggunaBaru++; }
  for (const itemRow of items) { const row = byMonth.get(monthKey(itemRow.createdAt)); if (row) row.barangDiunggah++; }
  for (const exchange of completed) { const row = byMonth.get(monthKey(exchange.updatedAt)); if (row) row.pertukaranSelesai++; }
  return NextResponse.json({ bulanan: [...byMonth.values()] });
}
