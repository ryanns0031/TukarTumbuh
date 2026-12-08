import { NextResponse } from "next/server";
import { reviewSchema } from "@/lib/validation";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/prisma";

export async function GET(request: Request) {
  const revieweeId = new URL(request.url).searchParams.get("revieweeId")?.trim();
  if (!revieweeId || revieweeId.length > 191) return NextResponse.json({ error: "Pengguna yang ingin dilihat ulasannya tidak valid." }, { status: 422 });
  const [reviews, aggregate] = await Promise.all([
    db().review.findMany({ where: { revieweeId }, orderBy: { createdAt: "desc" }, take: 12, select: { id: true, rating: true, ulasan: true, createdAt: true, reviewer: { select: { nama: true } } } }),
    db().review.aggregate({ where: { revieweeId }, _avg: { rating: true }, _count: { _all: true } }),
  ]);
  const averageRating = aggregate._avg.rating === null ? null : Math.round(aggregate._avg.rating * 10) / 10;
  return NextResponse.json({ reviews, averageRating, jumlah: aggregate._count._all });
}

export async function POST(request: Request) {
  const user = await currentUser(request);
  if (!user) return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  const parsed = reviewSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Rating harus 1 sampai 5 dan ulasan minimal 5 karakter." }, { status: 422 });
  const { exchangeRequestId, revieweeId, ...data } = parsed.data;
  const exchange = await db().exchangeRequest.findUnique({ where: { id: exchangeRequestId } });
  if (!exchange || exchange.status !== "SELESAI") return NextResponse.json({ error: "Ulasan hanya dapat diberikan setelah pertukaran selesai." }, { status: 409 });
  const otherId = user.id === exchange.ownerId ? exchange.requesterId : user.id === exchange.requesterId ? exchange.ownerId : null;
  if (!otherId || revieweeId !== otherId) return NextResponse.json({ error: "Ulasan hanya dapat diberikan kepada pihak lain dalam pertukaran." }, { status: 403 });
  try {
    const review = await db().review.create({ data: { ...data, exchangeRequestId, reviewerId: user.id, revieweeId } });
    return NextResponse.json({ review }, { status: 201 });
  } catch { return NextResponse.json({ error: "Ulasan untuk pengajuan ini sudah pernah dikirim." }, { status: 409 }); }
}
