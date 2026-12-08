import { NextResponse } from "next/server";
import { z } from "zod";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { SinglyLinkedList } from "@/lib/dataStructures/singlyLinkedList";

export async function GET(request: Request) {
  const user = await currentUser(request);
  if (!user) return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  const rows = await db().notification.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 100 });
  const list = new SinglyLinkedList<(typeof rows)[number]>();
  rows.forEach((row) => list.insert(row));
  return NextResponse.json({ notifications: list.traversal() });
}
export async function PATCH(request: Request) {
  const user = await currentUser(request);
  if (!user) return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  const parsed = z.object({ id: z.string().min(1).optional(), semua: z.boolean().optional() }).safeParse(await request.json());
  if (!parsed.success || (!parsed.data.id && !parsed.data.semua)) return NextResponse.json({ error: "Pilih notifikasi yang akan ditandai." }, { status: 422 });
  if (parsed.data.semua) await db().notification.updateMany({ where: { userId: user.id, sudahDibaca: false }, data: { sudahDibaca: true } });
  else await db().notification.updateMany({ where: { id: parsed.data.id, userId: user.id }, data: { sudahDibaca: true } });
  return NextResponse.json({ berhasil: true });
}
