import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/prisma";

export async function GET(request: Request) {
  const user = await currentUser(request);
  if (!user) return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  const exchanges = await db().exchangeRequest.findMany({ where: { status: { in: ["SELESAI", "DITOLAK", "DIBATALKAN"] }, OR: [{ requesterId: user.id }, { ownerId: user.id }] }, include: { targetItem: { select: { id: true, nama: true, images: true } }, details: { include: { offeredItem: { select: { id: true, nama: true, images: true } } } }, requester: { select: { id: true, nama: true } }, owner: { select: { id: true, nama: true } } }, orderBy: { updatedAt: "desc" } });
  return NextResponse.json({ exchanges });
}
