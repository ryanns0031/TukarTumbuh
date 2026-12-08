import { NextResponse } from "next/server";
import { z } from "zod";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/prisma";

type Context = { params: Promise<{ id: string }> };
export async function PATCH(request: Request, { params }: Context) {
  const admin = await currentUser(request);
  if (!admin || admin.role !== "ADMIN") return NextResponse.json({ error: "Akses admin diperlukan." }, { status: 403 });
  const { id } = await params;
  const parsed = z.object({ aktif: z.boolean() }).safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Pilih status aktif atau nonaktif." }, { status: 422 });
  if (id === admin.id && !parsed.data.aktif) return NextResponse.json({ error: "Admin tidak dapat menonaktifkan akunnya sendiri." }, { status: 409 });
  const target = await db().user.findUnique({ where: { id }, select: { id: true } });
  if (!target) return NextResponse.json({ error: "Pengguna tidak ditemukan." }, { status: 404 });
  const [user] = await db().$transaction([
    db().user.update({ where: { id }, data: { aktif: parsed.data.aktif }, select: { id: true, nama: true, email: true, aktif: true } }),
    db().adminLog.create({ data: { adminId: admin.id, aksi: parsed.data.aktif ? "Aktifkan pengguna" : "Nonaktifkan pengguna", target: `User:${id}` } }),
  ]);
  return NextResponse.json({ user });
}
