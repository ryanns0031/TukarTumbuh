import { NextResponse } from "next/server";
import { db } from "@/lib/prisma";

export async function GET() {
  const categories = await db().category.findMany({ orderBy: { nama: "asc" }, select: { id: true, parentId: true, nama: true } });
  return NextResponse.json({ categories });
}
