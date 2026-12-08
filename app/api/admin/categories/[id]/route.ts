import { NextResponse } from "next/server";
import { z } from "zod";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { categoryTree, categoryDescendantIds } from "@/lib/services/category-tree";

type Context = { params: Promise<{ id: string }> };
export async function PATCH(request: Request, { params }: Context) {
  const user = await currentUser(request);
  if (!user || user.role !== "ADMIN") return NextResponse.json({ error: "Akses admin diperlukan." }, { status: 403 });
  const { id } = await params;
  const parsed = z.object({ nama: z.string().trim().min(2).max(80), parentId: z.string().min(1).nullable().optional() }).safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Data kategori tidak valid." }, { status: 422 });
  if (parsed.data.parentId) {
    const descendants = categoryDescendantIds(await categoryTree(), id);
    if (descendants.includes(parsed.data.parentId)) return NextResponse.json({ error: "Kategori tidak dapat dipindahkan ke dalam salah satu turunannya." }, { status: 409 });
    const parent = await db().category.findUnique({ where: { id: parsed.data.parentId }, select: { id: true } });
    if (!parent) return NextResponse.json({ error: "Kategori induk tidak ditemukan." }, { status: 404 });
  }
  const category = await db().category.update({ where: { id }, data: parsed.data });
  await db().adminLog.create({ data: { adminId: user.id, aksi: "Ubah kategori", target: `Category:${id}` } });
  return NextResponse.json({ category });
}
export async function DELETE(request: Request, { params }: Context) {
  const user = await currentUser(request);
  if (!user || user.role !== "ADMIN") return NextResponse.json({ error: "Akses admin diperlukan." }, { status: 403 });
  const { id } = await params;
  const category = await db().category.findUnique({ where: { id }, include: { _count: { select: { items: true, children: true } } } });
  if (!category) return NextResponse.json({ error: "Kategori tidak ditemukan." }, { status: 404 });
  if (category._count.items || category._count.children) return NextResponse.json({ error: "Kategori yang masih dipakai atau memiliki subkategori tidak dapat dihapus." }, { status: 409 });
  await db().$transaction([db().category.delete({ where: { id } }), db().adminLog.create({ data: { adminId: user.id, aksi: "Hapus kategori", target: `Category:${id}` } })]);
  return NextResponse.json({ berhasil: true });
}
