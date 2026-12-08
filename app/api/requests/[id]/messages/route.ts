import { NextResponse } from "next/server";
import { z } from "zod";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { enforceRateLimit } from "@/lib/rate-limit";

type Context = { params: Promise<{ id: string }> };
const messageSchema = z.object({ isi: z.string().trim().min(1).max(3000) });
export async function GET(request: Request, { params }: Context) {
  const user = await currentUser(request);
  if (!user) return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  const { id } = await params;
  const record = await db().exchangeRequest.findUnique({ where: { id }, select: { requesterId: true, ownerId: true } });
  if (!record || (record.requesterId !== user.id && record.ownerId !== user.id)) return NextResponse.json({ error: "Percakapan tidak ditemukan." }, { status: 404 });
  const messages = await db().message.findMany({ where: { exchangeRequestId: id }, include: { sender: { select: { id: true, nama: true } } }, orderBy: { createdAt: "asc" } });
  return NextResponse.json({ messages });
}
export async function POST(request: Request, { params }: Context) {
  const user = await currentUser(request);
  if (!user) return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  const { id } = await params;
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Pesan tidak dapat dibaca." }, { status: 400 }); }
  const parsed = messageSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Pesan harus berisi maksimal 3.000 karakter." }, { status: 422 });
  try {
    const limit = await enforceRateLimit(request, "exchange-message", 30, 60_000, user.id);
    if (!limit.allowed) return NextResponse.json({ error: "Anda mengirim pesan terlalu cepat. Tunggu sebentar lalu coba lagi." }, { status: 429, headers: { "retry-after": String(limit.retryAfterSeconds) } });
    const message = await db().$transaction(async (tx) => {
      const record = await tx.exchangeRequest.findUnique({ where: { id }, select: { requesterId: true, ownerId: true, status: true } });
      if (!record || (record.requesterId !== user.id && record.ownerId !== user.id)) throw new Error("PERCAKAPAN_TIDAK_DITEMUKAN");
      if (["DITOLAK", "DIBATALKAN", "SELESAI"].includes(record.status)) throw new Error("PERCAKAPAN_DITUTUP");
      const created = await tx.message.create({ data: { exchangeRequestId: id, senderId: user.id, isi: parsed.data.isi }, include: { sender: { select: { id: true, nama: true } } } });
      const otherId = user.id === record.ownerId ? record.requesterId : record.ownerId;
      await tx.notification.create({ data: { userId: otherId, jenis: "PESAN_BARU", isi: "Anda menerima pesan baru pada percakapan barter." } });
      return created;
    });
    return NextResponse.json({ message }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "PERCAKAPAN_TIDAK_DITEMUKAN") return NextResponse.json({ error: "Percakapan tidak ditemukan." }, { status: 404 });
    if (error instanceof Error && error.message === "PERCAKAPAN_DITUTUP") return NextResponse.json({ error: "Percakapan ini sudah ditutup." }, { status: 409 });
    return NextResponse.json({ error: "Pesan belum dapat dikirim. Coba lagi." }, { status: 503 });
  }
}
