import type { StatusItem, StatusPengajuan } from "@/app/generated/prisma/client";

const transitions: Record<StatusPengajuan, readonly StatusPengajuan[]> = {
  MENUNGGU: ["DITERIMA", "DITOLAK", "NEGOSIASI", "DIBATALKAN"],
  NEGOSIASI: ["DITERIMA", "DITOLAK", "DIBATALKAN"],
  DITERIMA: ["DIJADWALKAN", "DIBATALKAN"],
  DIJADWALKAN: ["DALAM_PENGIRIMAN", "MENUNGGU_KONFIRMASI", "DIBATALKAN"],
  DALAM_PENGIRIMAN: ["MENUNGGU_KONFIRMASI"],
  MENUNGGU_KONFIRMASI: ["SELESAI"],
  DITOLAK: [], SELESAI: [], DIBATALKAN: [],
};

export function canTransitionRequest(from: StatusPengajuan, to: StatusPengajuan) { return transitions[from].includes(to); }
export function canTransitionItem(from: StatusItem, to: StatusItem) {
  const allowed: Partial<Record<StatusItem, StatusItem[]>> = {
    MENUNGGU_MODERASI: ["TERSEDIA", "DALAM_PROSES", "DITOLAK", "DINONAKTIFKAN"],
    TERSEDIA: ["DALAM_PROSES", "DINONAKTIFKAN"],
    DALAM_PROSES: ["TERSEDIA", "BERHASIL_DITUKAR"],
    DITOLAK: ["MENUNGGU_MODERASI", "DINONAKTIFKAN"],
    DINONAKTIFKAN: ["TERSEDIA", "MENUNGGU_MODERASI"],
    BERHASIL_DITUKAR: [],
  };
  return allowed[from]?.includes(to) ?? false;
}

export function assertRequestTransition(from: StatusPengajuan, to: StatusPengajuan) {
  if (!canTransitionRequest(from, to)) throw new Error(`Transisi pengajuan ${from} → ${to} tidak diperbolehkan.`);
}
