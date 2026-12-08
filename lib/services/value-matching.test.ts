import { describe, expect, it } from "vitest";
import {
  computeBundleFairness,
  computeValueMatch,
  findMatchingKeywords,
  suggestValueTier,
} from "./value-matching";

describe("value-matching service", () => {
  it("suggests sensible value tiers from category and condition", () => {
    expect(suggestValueTier("Buku dan Pendidikan", "CUKUP_LAYAK")).toBe(1);
    expect(suggestValueTier("Buku dan Pendidikan", "BAIK")).toBe(2);
    expect(suggestValueTier("Pakaian dan Aksesori", "SEPERTI_BARU")).toBe(3);
    expect(suggestValueTier("Elektronik", "BARU")).toBe(5);
  });

  it("ranks equal-tier nearby smart matches highest", () => {
    const target = {
      id: "t1",
      nama: "Jaket Denim Selvedge M",
      kondisi: "SEPERTI_BARU",
      nilaiGuna: 3,
      kecamatan: "Coblong",
      barangDiinginkan: "tas ransel kanvas atau sepatu",
      category: { nama: "Pakaian" },
    };
    const ideal = {
      id: "c1",
      nama: "Tas Ransel Kanvas 20L",
      kondisi: "SEPERTI_BARU",
      nilaiGuna: 3,
      kecamatan: "Coblong",
      category: { nama: "Tas" },
    };
    const distant = {
      id: "c2",
      nama: "Buku Saku",
      kondisi: "CUKUP_LAYAK",
      nilaiGuna: 1,
      kecamatan: "Antapani",
      category: { nama: "Buku" },
    };

    const idealScore = computeValueMatch(target, ideal, 0);
    const distantScore = computeValueMatch(target, distant, 4);

    expect(idealScore.isSmartMatch).toBe(true);
    expect(idealScore.score).toBeGreaterThanOrEqual(95);
    expect(idealScore.score).toBeGreaterThan(distantScore.score);
  });

  it("extracts meaningful keywords ignoring Indonesian stopwords", () => {
    expect(findMatchingKeywords("novel atau buku sastra yang bagus", "Novel Bumi Manusia", "Buku")).toContain("novel");
    expect(findMatchingKeywords("yang atau dan untuk", "Lampu Meja", "Rumah")).toEqual([]);
  });

  it("evaluates 1-to-1, under-value bundle suggestion, balanced bundle, and over-value offers", () => {
    const equalOne = computeBundleFairness(3, "SEPERTI_BARU", [{ nilaiGuna: 3, kondisi: "SEPERTI_BARU" }]);
    expect(equalOne.tone).toBe("balanced");
    expect(equalOne.score).toBeGreaterThanOrEqual(95);

    const under = computeBundleFairness(3, "SEPERTI_BARU", [{ nilaiGuna: 2, kondisi: "BAIK" }]);
    expect(under.tone).toBe("under");
    expect(under.verdict).toContain("Saran Bundel");

    const balancedBundle = computeBundleFairness(3, "SEPERTI_BARU", [
      { nilaiGuna: 2, kondisi: "SEPERTI_BARU" },
      { nilaiGuna: 1, kondisi: "SEPERTI_BARU" },
    ]);
    expect(balancedBundle.tone).toBe("balanced");
    expect(balancedBundle.verdict).toContain("Bundel");

    const over = computeBundleFairness(2, "BAIK", [{ nilaiGuna: 4, kondisi: "BARU" }]);
    expect(over.tone).toBe("over");
  });
});
