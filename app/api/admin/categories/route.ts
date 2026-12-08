import { NextResponse } from "next/server";
import { z } from "zod";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/prisma";

export async function GET(request: Request) {
  const user = await currentUser(request);
  if (!user || user.role !== "ADMIN") return NextResponse.json({ error: "Akses admin diperlukan." }, { status: 403 });
  const categories = await db().category.findMany({ include: { children: { orderBy: { nama: "asc" } }, _count: { select: { items: true } } }, orderBy: { nama: "asc" } });
  return NextResponse.json({ categories });
}
export async function POST(request: Request) {
  const user = await currentUser(request);
  if (!user || user.role !== "ADMIN") return NextResponse.json({ error: "Akses admin diperlukan." }, { status: 403 });
  const parsed = z.object({ nama: z.string().trim().min(2).max(80), parentId: z.string().min(1).nullable().optional() }).safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Nama kategori atau induk tidak valid." }, { status: 422 });
  const category = await db().category.create({ data: parsed.data });
  await db().adminLog.create({ data: { adminId: user.id, aksi: "Buat kategori", target: `Category:${category.id}` } });
  return NextResponse.json({ category }, { status: 201 });
}
