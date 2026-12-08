import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/prisma";

export async function GET(request: Request) {
  const admin = await currentUser(request);
  if (!admin || admin.role !== "ADMIN") return NextResponse.json({ error: "Akses admin diperlukan." }, { status: 403 });
  const q = new URL(request.url).searchParams.get("q")?.trim();
  const users = await db().user.findMany({ where: q ? { OR: [{ nama: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }] } : {}, select: { id: true, nama: true, email: true, role: true, aktif: true, createdAt: true, profile: { select: { kecamatan: true } } }, orderBy: { createdAt: "desc" }, take: 100 });
  return NextResponse.json({ users });
}
