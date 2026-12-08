import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/prisma";

export async function GET(request: Request) {
  const user = await currentUser(request);
  if (!user) return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  const items = await db().item.findMany({ where: { userId: user.id }, include: { category: true, images: true }, orderBy: { createdAt: "desc" } });
  return NextResponse.json({ items });
}
