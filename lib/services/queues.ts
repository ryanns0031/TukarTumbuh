import { Queue } from "@/lib/dataStructures/queue";
import { db } from "@/lib/prisma";

export async function moderationQueue() {
  const rows = await db().item.findMany({ where: { status: "MENUNGGU_MODERASI" }, include: { category: true, images: true, user: { select: { nama: true } } }, orderBy: { updatedAt: "asc" } });
  const queue = new Queue<typeof rows[number]>();
  rows.forEach((row) => queue.enqueue(row));
  return queue;
}

export async function reportQueue() {
  const rows = await db().report.findMany({ where: { status: "MENUNGGU" }, include: { pelapor: { select: { nama: true } } }, orderBy: { createdAt: "asc" } });
  const queue = new Queue<typeof rows[number]>();
  rows.forEach((row) => queue.enqueue(row));
  return queue;
}
