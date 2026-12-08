import { NextResponse } from "next/server";
import { reportSchema } from "@/lib/validation";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/prisma";

export async function POST(request: Request) {
  const user = await currentUser(request);
  if (!user) return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  const parsed = reportSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Laporan harus berisi alasan yang jelas." }, { status: 422 });
  const target = parsed.data.targetType === "USER" ? await db().user.findUnique({ where: { id: parsed.data.targetId }, select: { id: true } }) : await db().item.findUnique({ where: { id: parsed.data.targetId }, select: { id: true } });
  if (!target) return NextResponse.json({ error: "Target laporan tidak ditemukan." }, { status: 404 });
  const report = await db().report.create({ data: { ...parsed.data, pelaporId: user.id } });
  return NextResponse.json({ report }, { status: 201 });
}
