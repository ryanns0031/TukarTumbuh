import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/prisma";
import { readUpload } from "@/lib/uploads";

type Context = { params: Promise<{ fileName: string }> };
export async function GET(request: Request, { params }: Context) {
  const { fileName } = await params;
  const path = `/api/uploads/${fileName}`;
  const isImageFile = /\.(jpg|png|webp)$/.test(fileName);
  const image = isImageFile
    ? await db().itemImage.findFirst({ where: { path }, select: { item: { select: { id: true, userId: true, status: true } } } })
    : null;
  const proof = isImageFile
    ? null
    : await db().exchangeDelivery.findFirst({ where: { buktiPengirimanPath: path }, select: { exchangeRequest: { select: { requesterId: true, ownerId: true } } } });
  if (!image && !proof) return NextResponse.json({ error: "Berkas tidak ditemukan." }, { status: 404 });
  let privateImage = false;
  if (image && image.item.status !== "TERSEDIA") {
    const user = await currentUser(request);
    if (!user) return NextResponse.json({ error: "Foto ini hanya dapat dibuka oleh pemilik, peserta pertukaran, atau admin." }, { status: 403 });
    const exchange = await db().exchangeRequest.findFirst({
      where: { status: { notIn: ["DITOLAK", "DIBATALKAN"] }, OR: [{ targetItemId: image.item.id }, { details: { some: { offeredItemId: image.item.id } } }] },
      select: { requesterId: true, ownerId: true },
    });
    const participant = exchange?.requesterId === user.id || exchange?.ownerId === user.id;
    if (image.item.userId !== user.id && user.role !== "ADMIN" && !participant) return NextResponse.json({ error: "Foto ini hanya dapat dibuka oleh pemilik, peserta pertukaran, atau admin." }, { status: 403 });
    privateImage = true;
  }
  if (proof) {
    const user = await currentUser(request);
    const exchange = proof.exchangeRequest;
    if (!user || (exchange.requesterId !== user.id && exchange.ownerId !== user.id)) return NextResponse.json({ error: "Berkas ini hanya dapat dibuka oleh peserta pertukaran." }, { status: 403 });
  }
  try {
    const { buffer, contentType } = await readUpload(fileName);
    const isImage = contentType.startsWith("image/");
    return new Response(new Uint8Array(buffer), { headers: { "content-type": contentType, "content-disposition": isImage ? "inline" : `attachment; filename="${fileName}"`, "cache-control": proof || privateImage ? "private, no-store" : "public, max-age=3600", "x-content-type-options": "nosniff" } });
  } catch {
    return NextResponse.json({ error: "Berkas tidak ditemukan." }, { status: 404 });
  }
}
