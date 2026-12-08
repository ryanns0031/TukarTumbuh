import { afterEach, describe, expect, it } from "vitest";
import { unlink } from "node:fs/promises";
import path from "node:path";
import { saveUpload } from "./uploads";

const created: string[] = [];
afterEach(async () => { await Promise.all(created.splice(0).map((file) => unlink(file).catch(() => undefined))); });

describe("validasi unggahan lokal", () => {
  it("menolak isi yang tidak cocok dengan MIME gambar", async () => {
    const file = new File([new Uint8Array([1, 2, 3, 4, 5])], "foto.png", { type: "image/png" });
    await expect(saveUpload(file, "image")).rejects.toThrow("Tipe berkas tidak didukung");
  });

  it("mengganti nama berkas dari klien dengan UUID acak", async () => {
    const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/XioAAAAASUVORK5CYII=", "base64");
    const file = new File([png], "../../foto-pribadi.png", { type: "image/png" });
    const saved = await saveUpload(file, "image");
    const basename = path.basename(saved);
    expect(saved).toMatch(/^\/api\/uploads\/[0-9a-f-]+\.png$/);
    expect(basename).not.toContain("foto-pribadi");
    created.push(path.join(process.cwd(), "storage", "uploads", basename));
  });

  it("menerapkan batas ukuran 10 MB", async () => {
    const file = new File([new Uint8Array(10 * 1024 * 1024 + 1)], "besar.png", { type: "image/png" });
    await expect(saveUpload(file, "image")).rejects.toThrow("Ukuran berkas maksimal 10 MB.");
  });
});
