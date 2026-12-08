export type ConditionKey = "BARU" | "SEPERTI_BARU" | "BAIK" | "CUKUP_LAYAK";

export type ValueTierInfo = {
  tier: number;
  label: string;
  description: string;
};

export const VALUE_TIERS: readonly ValueTierInfo[] = [
  { tier: 1, label: "Ringan", description: "Barang kecil/harian seperti buku saku, alat tulis, atau aksesori ringan" },
  { tier: 2, label: "Harian", description: "Barang pakai rutin seperti novel, pakaian kasual, atau dekorasi kecil" },
  { tier: 3, label: "Menengah", description: "Jaket, tas ransel, sepatu, atau perlengkapan rumah berkualitas" },
  { tier: 4, label: "Tinggi", description: "Elektronik fungsional, koleksi spesial, atau perlengkapan hobi utama" },
  { tier: 5, label: "Premium", description: "Barang bernilai guna sangat tinggi, gawai, atau set koleksi lengkap" },
] as const;

export const CONDITION_RANK: Record<string, number> = {
  CUKUP_LAYAK: 1,
  BAIK: 2,
  SEPERTI_BARU: 3,
  BARU: 4,
};

const STOPWORDS = new Set([
  "yang", "atau", "dan", "dengan", "untuk", "dari", "bisa", "apa", "saja",
  "barang", "lain", "lainnya", "bebas", "terima", "cari", "mencari", "ingin",
  "ditukar", "tukar", "bekas", "layak", "pakai", "baru", "bagus", "seperti",
  "misal", "misalnya", "dll", "dsb", "atau", "juga", "sama", "ukuran",
]);

export function clampTier(tier?: number | null): number {
  if (typeof tier !== "number" || !Number.isFinite(tier)) return 2;
  return Math.max(1, Math.min(5, Math.round(tier)));
}

export function valueTierLabel(tier?: number | null): string {
  const safe = clampTier(tier);
  return VALUE_TIERS[safe - 1]?.label ?? "Harian";
}

export function suggestValueTier(categoryName?: string | null, kondisi?: string | null): number {
  const lower = (categoryName ?? "").toLowerCase();
  let base = 2;
  if (/(elektronik|audio|gawai|kamera|laptop|sepeda|olahraga)/.test(lower)) {
    base = 4;
  } else if (/(pakaian|kemeja|jaket|tas|sepatu|rumah|dapur|dekor|hobi)/.test(lower)) {
    base = 3;
  } else if (/(buku|novel|pelajaran|pendidikan|sekolah)/.test(lower)) {
    base = 2;
  }

  let delta = 0;
  if (kondisi === "BARU") delta = 1;
  else if (kondisi === "SEPERTI_BARU") delta = 0;
  else if (kondisi === "BAIK") delta = base >= 4 ? -1 : 0;
  else if (kondisi === "CUKUP_LAYAK") delta = -1;

  return clampTier(base + delta);
}

function tokenize(text?: string | null): string[] {
  if (!text) return [];
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((token) => token.length >= 3 && !STOPWORDS.has(token));
}

export function findMatchingKeywords(
  desiredText?: string | null,
  itemName?: string | null,
  categoryName?: string | null,
  description?: string | null,
): string[] {
  const desiredTokens = tokenize(desiredText);
  if (!desiredTokens.length) return [];
  const haystack = `${itemName ?? ""} ${categoryName ?? ""} ${description ?? ""}`.toLowerCase();
  const matched = new Set<string>();
  for (const token of desiredTokens) {
    if (haystack.includes(token)) matched.add(token);
  }
  return [...matched];
}

export type MatchableItem = {
  id: string;
  nama: string;
  deskripsi?: string | null;
  kondisi: string;
  nilaiGuna?: number | null;
  kecamatan?: string | null;
  kecamatanId?: string | null;
  barangDiinginkan?: string | null;
  category?: { id?: string; nama?: string | null } | null;
};

export type ValueMatchResult = {
  score: number;
  tierDiff: number;
  isSmartMatch: boolean;
  bfsDistance: number | null;
  bfsLabel: string;
  reason: string;
};

export function formatBfsLabel(distance: number | null, fallbackDistrict?: string | null): string {
  if (distance === 0) return "Kecamatan sama";
  if (distance !== null && distance > 0) return `${distance} langkah BFS`;
  return fallbackDistrict || "Lintas wilayah";
}

export function computeValueMatch(
  target: MatchableItem,
  candidate: MatchableItem,
  bfsDistance: number | null,
): ValueMatchResult {
  const targetTier = clampTier(target.nilaiGuna);
  const candidateTier = clampTier(candidate.nilaiGuna);
  const tierDiff = Math.abs(targetTier - candidateTier);

  // 1. Selisih Tingkat Nilai Guna (bobot terbesar: maks 50)
  const tierPoints = tierDiff === 0 ? 50 : tierDiff === 1 ? 34 : tierDiff === 2 ? 16 : 4;

  // 2. Kesesuaian Kondisi Barang (maks 22)
  const condDiff = Math.abs((CONDITION_RANK[target.kondisi] ?? 2) - (CONDITION_RANK[candidate.kondisi] ?? 2));
  const condPoints = condDiff === 0 ? 22 : condDiff === 1 ? 16 : condDiff === 2 ? 9 : 4;

  // 3. Kedekatan Wilayah BFS (maks 18)
  let locationPoints = 4;
  if (bfsDistance === 0) locationPoints = 18;
  else if (bfsDistance === 1) locationPoints = 15;
  else if (bfsDistance === 2) locationPoints = 11;
  else if (bfsDistance === 3) locationPoints = 7;
  else if (
    bfsDistance === null &&
    target.kecamatan &&
    candidate.kecamatan &&
    target.kecamatan.trim().toLowerCase() === candidate.kecamatan.trim().toLowerCase()
  ) {
    locationPoints = 16;
  }

  // 4. Bonus Kecocokan Kata Kunci barangDiinginkan (maks 10)
  const forwardMatch = findMatchingKeywords(
    target.barangDiinginkan,
    candidate.nama,
    candidate.category?.nama,
    candidate.deskripsi,
  );
  const reverseMatch = findMatchingKeywords(
    candidate.barangDiinginkan,
    target.nama,
    target.category?.nama,
    target.deskripsi,
  );
  const isSmartMatch = forwardMatch.length > 0 || reverseMatch.length > 0;
  const keywordPoints = isSmartMatch ? 10 : 0;

  const score = Math.max(10, Math.min(99, tierPoints + condPoints + locationPoints + keywordPoints));
  const bfsLabel = formatBfsLabel(bfsDistance, candidate.kecamatan);

  let reason = "Alternatif pertukaran tersedia";
  if (isSmartMatch && tierDiff === 0) reason = "Smart Match · Tingkat nilai setara";
  else if (isSmartMatch) reason = "Cocok dengan barang yang diinginkan";
  else if (tierDiff === 0 && condDiff === 0) reason = "Tingkat nilai & kondisi identik";
  else if (tierDiff === 0 && bfsDistance !== null && bfsDistance <= 2) reason = `Nilai guna setara · ${bfsLabel}`;
  else if (tierDiff === 0) reason = `Tingkat nilai ${candidateTier} (${valueTierLabel(candidateTier)}) setara`;
  else if (tierDiff === 1) reason = "Selisih 1 tingkat · cocok untuk negosiasi";

  return { score, tierDiff, isSmartMatch, bfsDistance, bfsLabel, reason };
}

export type BundleFairnessResult = {
  score: number;
  tone: "balanced" | "under" | "over";
  verdict: string;
  note: string;
  targetTier: number;
  offeredTierTotal: number;
};

export function computeBundleFairness(
  targetTierInput: number | null | undefined,
  targetKondisi: string,
  offeredItems: Array<{ nilaiGuna?: number | null; kondisi: string; nama?: string }>,
): BundleFairnessResult {
  const targetTier = clampTier(targetTierInput);
  if (!offeredItems.length) {
    return {
      score: 0,
      tone: "under",
      verdict: "Pilih barang tawaran",
      note: "Pilih 1 atau lebih barang milik Anda untuk melihat kesetaraan nilai barter.",
      targetTier,
      offeredTierTotal: 0,
    };
  }

  const offeredTierTotal = offeredItems.reduce((sum, item) => sum + clampTier(item.nilaiGuna), 0);
  const diff = offeredTierTotal - targetTier;

  const avgCond =
    offeredItems.reduce((sum, item) => sum + (CONDITION_RANK[item.kondisi] ?? 2), 0) / offeredItems.length;
  const targetCondRank = CONDITION_RANK[targetKondisi] ?? 2;
  const condGap = Math.abs(avgCond - targetCondRank);
  const condPenalty = Math.round(condGap * 4);

  if (diff === 0) {
    const score = Math.max(85, Math.min(99, 98 - condPenalty));
    const isBundle = offeredItems.length > 1;
    return {
      score,
      tone: "balanced",
      verdict: isBundle ? `Setara dengan Bundel (${offeredItems.length} barang)` : "Sangat Setara (1-lawan-1)",
      note: isBundle
        ? `Kombinasi ${offeredItems.length} barang (total Tingkat ${offeredTierTotal}) seimbang dengan barang target (Tingkat ${targetTier}).`
        : `Tingkat nilai (${offeredTierTotal}/5) seimbang dengan barang target. Peluang disetujui tinggi.`,
      targetTier,
      offeredTierTotal,
    };
  }

  if (diff < 0) {
    const missing = Math.abs(diff);
    const score = Math.max(35, Math.min(82, 84 - missing * 14 - condPenalty));
    return {
      score,
      tone: "under",
      verdict: `Saran Bundel +1 barang (kurang ${missing} tingkat)`,
      note: `Total nilai tawaran (Tingkat ${offeredTierTotal}) masih di bawah target (Tingkat ${targetTier}). Tambahkan 1 barang Tingkat ${Math.min(5, missing)} agar lebih seimbang.`,
      targetTier,
      offeredTierTotal,
    };
  }

  const extra = diff;
  const score = Math.max(55, Math.min(88, 86 - extra * 10 - Math.round(condPenalty / 2)));
  return {
    score,
    tone: "over",
    verdict: "Nilai Barangmu Lebih Tinggi",
    note: `Total nilai tawaranmu (Tingkat ${offeredTierTotal}) lebih tinggi ${extra} tingkat dari target (Tingkat ${targetTier}). Pastikan kamu sudah nyaman sebelum mengajukan.`,
    targetTier,
    offeredTierTotal,
  };
}
