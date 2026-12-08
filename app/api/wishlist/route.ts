import { NextResponse } from "next/server";
import { z } from "zod";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/prisma";

const toggleSchema = z.object({ itemId: z.string().min(1).max(80) });

export async function GET(request: Request) {
  const user = await currentUser(request);
  if (!user) return NextResponse.json({ error: "Silakan masuk untuk melihat daftar simpan." }, { status: 401 });
  const rows = await db().wishlist.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    include: {
      item: {
        include: {
          images: true,
          category: true,
          user: { select: { id: true, nama: true } },
        },
      },
    },
  });
  return NextResponse.json({
    items: rows.map((row) => ({ ...row.item, savedAt: row.createdAt })),
    itemIds: rows.map((row) => row.itemId),
  });
}

export async function POST(request: Request) {
  const user = await currentUser(request);
  if (!user) return NextResponse.json({ error: "Silakan masuk untuk menyimpan barang." }, { status: 401 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Data tidak valid." }, { status: 400 }); }
  const parsed = toggleSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Barang tidak valid." }, { status: 422 });

  const { itemId } = parsed.data;
  const item = await db().item.findUnique({ where: { id: itemId }, select: { id: true, status: true } });
  if (!item) return NextResponse.json({ error: "Barang tidak ditemukan." }, { status: 404 });

  const existing = await db().wishlist.findUnique({ where: { userId_itemId: { userId: user.id, itemId } } });
  let wishlisted: boolean;
  if (existing) {
    await db().wishlist.delete({ where: { id: existing.id } });
    wishlisted = false;
  } else {
    if (item.status !== "TERSEDIA") return NextResponse.json({ error: "Barang sudah tidak tersedia untuk disimpan." }, { status: 409 });
    await db().wishlist.create({ data: { userId: user.id, itemId } });
    wishlisted = true;
  }
  const count = await db().wishlist.count({ where: { itemId } });
  return NextResponse.json({ wishlisted, count });
}
