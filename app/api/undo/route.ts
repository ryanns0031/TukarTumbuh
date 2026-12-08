import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { peekAction, undoLastAction } from "@/lib/services/history";
import { db } from "@/lib/prisma";

export async function GET(request: Request) {
  const user = await currentUser(request);
  if (!user) return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  const action = await peekAction(user.sessionId, user.id);
  const label = action?.kind === "item" ? "perubahan status barang" : action?.kind === "request" ? "perubahan status pengajuan" : action?.kind === "moderation" ? "keputusan moderasi terakhir" : null;
  return NextResponse.json({ tersedia: !!action, label });
}

export async function POST(request: Request) {
  const user = await currentUser(request);
  if (!user) return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  const action = await peekAction(user.sessionId, user.id);
  const result = await undoLastAction(user.sessionId, user.id);
  if (result.error) return NextResponse.json({ error: result.error }, { status: 409 });
  if (user.role === "ADMIN" && action?.kind === "moderation") await db().adminLog.create({ data: { adminId: user.id, aksi: "Batalkan moderasi", target: `Item:${action.id}` } });
  return NextResponse.json({ berhasil: true });
}
