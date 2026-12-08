import { describe, expect, it } from "vitest";
import { canTransitionItem, canTransitionRequest } from "./status";

describe("alur status", () => {
  it("mengizinkan barang yang ditolak dikirim kembali untuk moderasi", () => {
    expect(canTransitionItem("DITOLAK", "MENUNGGU_MODERASI")).toBe(true);
  });

  it("mencegah pembatalan setelah barang masuk pengiriman", () => {
    expect(canTransitionRequest("DALAM_PENGIRIMAN", "DIBATALKAN")).toBe(false);
    expect(canTransitionRequest("DALAM_PENGIRIMAN", "MENUNGGU_KONFIRMASI")).toBe(true);
  });
});
