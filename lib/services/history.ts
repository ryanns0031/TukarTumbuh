import type { Prisma } from "@/app/generated/prisma/client";
import { Stack } from "@/lib/dataStructures/stack";
import { db } from "@/lib/prisma";

export type ReversibleAction =
  | { kind: "item"; id: string; previous: "TERSEDIA" | "DINONAKTIFKAN"; next: "TERSEDIA" | "DINONAKTIFKAN" }
  | { kind: "request"; id: string; previous: "MENUNGGU" | "NEGOSIASI"; next: "MENUNGGU" | "NEGOSIASI" | "DITERIMA" }
  | { kind: "moderation"; id: string; previous: "MENUNGGU_MODERASI"; next: "TERSEDIA" | "DITOLAK" };

function parseAction(value: Prisma.JsonValue): ReversibleAction | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const item = value as Record<string, Prisma.JsonValue>;
  if (typeof item.id !== "string") return null;
  if (item.kind === "item" && ["TERSEDIA", "DINONAKTIFKAN"].includes(String(item.previous)) && ["TERSEDIA", "DINONAKTIFKAN"].includes(String(item.next))) return item as unknown as ReversibleAction;
  if (item.kind === "request" && ["MENUNGGU", "NEGOSIASI"].includes(String(item.previous)) && ["MENUNGGU", "NEGOSIASI", "DITERIMA"].includes(String(item.next))) return item as unknown as ReversibleAction;
  if (item.kind === "moderation" && item.previous === "MENUNGGU_MODERASI" && ["TERSEDIA", "DITOLAK"].includes(String(item.next))) return item as unknown as ReversibleAction;
  return null;
}

async function sessionStack(sessionId: string, userId: string) {
  const entries = await db().sessionAction.findMany({ where: { sessionId, userId }, orderBy: [{ createdAt: "asc" }, { id: "asc" }], take: 20 });
  const stack = new Stack<ReversibleAction>();
  for (const entry of entries) { const action = parseAction(entry.action); if (action) stack.push(action); }
  return stack;
}

export async function recordAction(sessionId: string, userId: string, action: ReversibleAction) {
  try {
    const client = db();
    await client.sessionAction.create({ data: { sessionId, userId, action: action as Prisma.InputJsonValue } });
    const retained = await client.sessionAction.findMany({ where: { sessionId, userId }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 20, select: { id: true } });
    await client.sessionAction.deleteMany({ where: { sessionId, userId, id: { notIn: retained.map((entry) => entry.id) } } });
  } catch {
    // Undo tidak mengubah keberhasilan aksi utama jika penyimpanan riwayat sementara gagal.
  }
}

export async function peekAction(sessionId: string, userId: string) {
  const stack = await sessionStack(sessionId, userId);
  return stack.peek();
}

export async function undoLastAction(sessionId: string, actorId: string) {
  const entry = await db().sessionAction.findFirst({ where: { sessionId, userId: actorId }, orderBy: [{ createdAt: "desc" }, { id: "desc" }] });
  const action = entry ? parseAction(entry.action) : null;
  if (!entry || !action) return { error: "Belum ada tindakan yang dapat dibatalkan." } as const;
  try {
    await db().$transaction(async (tx) => {
      if (action.kind === "request") {
        const request = await tx.exchangeRequest.findUnique({ where: { id: action.id }, include: { confirmations: true, delivery: true } });
        if (!request || request.confirmations.length || request.delivery || request.status !== action.next) throw new Error("TINDAKAN_TIDAK_DAPAT_DIBATALKAN");
        const changed = await tx.exchangeRequest.updateMany({ where: { id: action.id, status: action.next, updatedAt: request.updatedAt }, data: { status: action.previous } });
        if (!changed.count) throw new Error("TINDAKAN_TIDAK_DAPAT_DIBATALKAN");
        const otherId = actorId === request.ownerId ? request.requesterId : request.ownerId;
        await tx.notification.create({ data: { userId: otherId, jenis: "PERUBAHAN_STATUS", isi: "Status pengajuan barter dikembalikan sebelum pertukaran disepakati." } });
      } else if (action.kind === "item") {
        const item = await tx.item.findUnique({ where: { id: action.id } });
        if (!item || item.userId !== actorId || item.status !== action.next) throw new Error("TINDAKAN_TIDAK_DAPAT_DIBATALKAN");
        const changed = await tx.item.updateMany({ where: { id: action.id, userId: actorId, status: action.next }, data: { status: action.previous } });
        if (!changed.count) throw new Error("TINDAKAN_TIDAK_DAPAT_DIBATALKAN");
        await tx.notification.create({ data: { userId: actorId, jenis: "PERUBAHAN_STATUS", isi: "Perubahan status barang berhasil dibatalkan." } });
      } else {
        const item = await tx.item.findUnique({ where: { id: action.id }, include: { targetedBy: { where: { status: { notIn: ["DITOLAK", "DIBATALKAN"] } } } } });
        if (!item || item.status !== action.next || item.targetedBy.length) throw new Error("TINDAKAN_TIDAK_DAPAT_DIBATALKAN");
        const changed = await tx.item.updateMany({ where: { id: action.id, status: action.next }, data: { status: action.previous, alasanPenolakan: null } });
        if (!changed.count) throw new Error("TINDAKAN_TIDAK_DAPAT_DIBATALKAN");
        await tx.notification.create({ data: { userId: item.userId, jenis: "PERUBAHAN_STATUS", isi: `Moderasi barang “${item.nama}” dibatalkan dan akan ditinjau kembali.` } });
      }
      await tx.sessionAction.delete({ where: { id: entry.id } });
    });
    const stack = await sessionStack(sessionId, actorId);
    stack.pop();
    return { success: true } as const;
  } catch {
    return { error: "Tindakan ini sudah disepakati atau berubah, sehingga tidak dapat dibatalkan." } as const;
  }
}
