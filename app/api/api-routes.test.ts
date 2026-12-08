import { beforeEach, describe, expect, it, vi } from "vitest";
import { Queue } from "@/lib/dataStructures/queue";

const mocks = vi.hoisted(() => ({
  currentUser: vi.fn(), createToken: vi.fn(), hash: vi.fn(), compare: vi.fn(), saveUpload: vi.fn(), moderationQueue: vi.fn(), recordAction: vi.fn(),
  user: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn(), count: vi.fn() },
  userProfile: { upsert: vi.fn(), findUnique: vi.fn() },
  category: { findUnique: vi.fn(), findMany: vi.fn() },
  item: { findUnique: vi.fn(), findFirst: vi.fn(), create: vi.fn(), update: vi.fn(), updateMany: vi.fn(), findMany: vi.fn(), count: vi.fn() },
  exchangeRequest: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn(), count: vi.fn() },
  exchangeDetail: { create: vi.fn(), findMany: vi.fn() },
  exchangeDelivery: { upsert: vi.fn(), update: vi.fn() },
  exchangeConfirmation: { create: vi.fn(), count: vi.fn() },
  review: { create: vi.fn() },
  notification: { create: vi.fn() },
  adminLog: { create: vi.fn(), findMany: vi.fn() },
  report: { count: vi.fn() },
  passwordResetToken: { updateMany: vi.fn(), create: vi.fn(), findFirst: vi.fn() },
  sessionAction: { create: vi.fn(), findMany: vi.fn(), deleteMany: vi.fn(), findFirst: vi.fn(), delete: vi.fn() },
  tx: { item: { findUnique: vi.fn(), update: vi.fn(), updateMany: vi.fn() }, exchangeRequest: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn(), updateMany: vi.fn() }, exchangeDelivery: { upsert: vi.fn() }, exchangeConfirmation: { create: vi.fn(), count: vi.fn() }, passwordResetToken: { updateMany: vi.fn() }, user: { findUnique: vi.fn(), update: vi.fn() }, sessionAction: { delete: vi.fn() }, adminLog: { create: vi.fn() }, report: { updateMany: vi.fn(), findUniqueOrThrow: vi.fn() }, notification: { create: vi.fn() } },
  transaction: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({ db: () => ({ ...mocks, $transaction: mocks.transaction }) }));
vi.mock("@/lib/auth", () => ({ currentUser: mocks.currentUser, createToken: mocks.createToken, AUTH_COOKIE: "tt_session" }));
vi.mock("bcryptjs", () => ({ hash: mocks.hash, compare: mocks.compare }));
vi.mock("@/lib/uploads", () => ({ saveUpload: mocks.saveUpload }));
vi.mock("@/lib/services/queues", () => ({ moderationQueue: mocks.moderationQueue }));
vi.mock("@/lib/services/history", () => ({ recordAction: mocks.recordAction }));
vi.mock("@/lib/rate-limit", () => ({ enforceRateLimit: vi.fn(async () => ({ allowed: true, retryAfterSeconds: 0 })) }));

import { POST as register } from "@/app/api/auth/register/route";
import { POST as login } from "@/app/api/auth/login/route";
import { POST as addItem } from "@/app/api/items/route";
import { PATCH as moderate } from "@/app/api/admin/moderation/route";
import { POST as createRequest } from "@/app/api/requests/route";
import { PATCH as chooseDelivery } from "@/app/api/requests/[id]/delivery/route";
import { POST as confirmExchange } from "@/app/api/requests/[id]/confirm/route";
import { POST as createReview } from "@/app/api/reviews/route";
import { GET as adminDashboard } from "@/app/api/admin/dashboard/route";
import { PATCH as editItem } from "@/app/api/items/[id]/route";
import { PATCH as updateRequest } from "@/app/api/requests/[id]/route";
import { POST as forgotPassword } from "@/app/api/auth/forgot-password/route";
import { POST as resetPassword } from "@/app/api/auth/reset-password/route";
import { GET as catalogItems } from "@/app/api/items/route";

const actor = { id: "requester-1", nama: "Raka", email: "raka@example.test", role: "USER" as const, aktif: true };
const target = { id: "item-target", userId: "owner-1", nama: "Buku cerita", status: "TERSEDIA" };
const offered = { id: "item-offer", userId: actor.id, nama: "Tas kain", status: "TERSEDIA" };

beforeEach(() => {
  vi.clearAllMocks();
  mocks.currentUser.mockResolvedValue(actor);
  mocks.createToken.mockResolvedValue("signed.jwt.token");
  mocks.hash.mockResolvedValue("hashed-password");
  mocks.compare.mockResolvedValue(true);
  mocks.saveUpload.mockResolvedValue("/uploads/random.png");
  mocks.user.findUnique.mockResolvedValue(null);
  mocks.user.create.mockResolvedValue({ id: "new-user", nama: "Rani", role: "USER" });
  mocks.category.findUnique.mockResolvedValue({ id: "cat-book" });
  mocks.item.create.mockResolvedValue({ id: "new-item", status: "MENUNGGU_MODERASI" });
  mocks.item.findUnique.mockResolvedValue({ ...target, userId: "someone-else" });
  mocks.item.findFirst.mockResolvedValue({ id: "catalog-item-2" });
  mocks.item.update.mockResolvedValue({ id: target.id });
  mocks.item.updateMany.mockResolvedValue({ count: 1 });
  mocks.exchangeRequest.findUnique.mockResolvedValue(null);
  mocks.exchangeRequest.create.mockResolvedValue({ id: "exchange-1", targetItemId: target.id });
  mocks.exchangeDelivery.upsert.mockResolvedValue({ exchangeRequestId: "exchange-1", metode: "COD", pilihanPemohon: "COD", pilihanPemilik: null });
  mocks.exchangeConfirmation.create.mockResolvedValue({ id: "confirm-1" });
  mocks.exchangeConfirmation.count.mockResolvedValue(1);
  mocks.passwordResetToken.updateMany.mockResolvedValue({ count: 1 });
  mocks.passwordResetToken.create.mockResolvedValue({ id: "reset-1" });
  mocks.passwordResetToken.findFirst.mockResolvedValue({ id: "reset-1", userId: actor.id });
  mocks.review.create.mockResolvedValue({ id: "review-1", rating: 5 });
  mocks.notification.create.mockResolvedValue({ id: "notification-1" });
  mocks.adminLog.create.mockResolvedValue({ id: "log-1" });
  mocks.tx.item.findUnique.mockImplementation(async ({ where }: { where: { id: string } }) => where.id === target.id ? target : offered);
  mocks.tx.user.findUnique.mockResolvedValue({ aktif: true });
  mocks.tx.item.update.mockResolvedValue({ id: target.id, status: "MENUNGGU_MODERASI", images: [] });
  mocks.tx.item.updateMany.mockResolvedValue({ count: 1 });
  mocks.tx.exchangeRequest.create.mockResolvedValue({ id: "exchange-1", targetItemId: target.id });
  mocks.tx.exchangeRequest.findUnique.mockImplementation((args: unknown) => mocks.exchangeRequest.findUnique(args));
  mocks.tx.exchangeDelivery.upsert.mockImplementation(({ create }: { create: unknown }) => Promise.resolve(create));
  mocks.tx.exchangeConfirmation.create.mockResolvedValue({ id: "confirm-1" });
  mocks.tx.exchangeConfirmation.count.mockResolvedValue(1);
  mocks.tx.exchangeRequest.updateMany.mockResolvedValue({ count: 1 });
  mocks.tx.passwordResetToken.updateMany.mockResolvedValue({ count: 1 });
  mocks.tx.user.update.mockResolvedValue({ id: actor.id });
  mocks.tx.sessionAction.delete.mockResolvedValue({ id: "action-1" });
  mocks.tx.adminLog.create.mockResolvedValue({ id: "log-1" });
  mocks.tx.exchangeRequest.update.mockResolvedValue({ id: "exchange-1", status: "MENUNGGU_KONFIRMASI" });
  mocks.tx.notification.create.mockResolvedValue({ id: "notification-2" });
  mocks.transaction.mockImplementation(async (operation: unknown) => Array.isArray(operation) ? Promise.all(operation) : (operation as (tx: typeof mocks.tx) => unknown)(mocks.tx));
  mocks.moderationQueue.mockImplementation(async () => { const queue = new Queue<{ id: string; nama: string; userId: string; status: "MENUNGGU_MODERASI" }>(); queue.enqueue({ id: "moderation-1", nama: "Buku", userId: "owner-1", status: "MENUNGGU_MODERASI" }); return queue; });
});

describe("API TUKARTUMBUH", () => {
  it("mendaftarkan pengguna dan membuat cookie sesi aman", async () => {
    const response = await register(new Request("http://localhost/api/auth/register", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ nama: "Rani", email: "RANI@example.test", password: "sandi-rahasia" }) }));
    expect(response.status).toBe(201); expect(mocks.hash).toHaveBeenCalledWith("sandi-rahasia", 12); expect(response.headers.get("set-cookie")).toContain("HttpOnly"); expect(response.headers.get("set-cookie")).toContain("SameSite=strict"); expect(mocks.user.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.not.objectContaining({ profile: expect.anything() }) }));
  });

  it("login memakai bcrypt dan mengembalikan cookie sesi", async () => {
    mocks.user.findUnique.mockResolvedValue({ id: actor.id, nama: actor.nama, role: "USER", aktif: true, passwordHash: "hashed-password" });
    const response = await login(new Request("http://localhost/api/auth/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: "raka@example.test", password: "sandi-rahasia" }) }));
    expect(response.status).toBe(200); expect(mocks.compare).toHaveBeenCalledWith("sandi-rahasia", "hashed-password"); expect(response.headers.get("set-cookie")).toContain("tt_session=");
  });

  it("mengirim tautan pemulihan tanpa menyimpan token mentah", async () => {
    mocks.user.findUnique.mockResolvedValue({ id: actor.id, nama: actor.nama, aktif: true });
    const response = await forgotPassword(new Request("http://localhost/api/auth/forgot-password", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: "raka@example.test" }) }));
    const body = await response.json();
    expect(response.status).toBe(200); expect(body.resetUrl).toContain("/atur-ulang-kata-sandi?token=");
    expect(mocks.passwordResetToken.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ tokenHash: expect.not.stringContaining(body.resetUrl.split("token=")[1]) }) }));
  });

  it("mengatur ulang kata sandi satu kali dan menaikkan versi sesi", async () => {
    const response = await resetPassword(new Request("http://localhost/api/auth/reset-password", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token: "a".repeat(43), password: "sandi-baru-aman" }) }));
    expect(response.status).toBe(200); expect(mocks.tx.user.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: actor.id }, data: expect.objectContaining({ authVersion: { increment: 1 } }) })); expect(mocks.tx.passwordResetToken.updateMany).toHaveBeenCalled();
  });

  it("menerima unggahan barang, menyimpan foto bernama acak, dan menunggu moderasi", async () => {
    const form = new FormData();
    for (const [key, value] of Object.entries({ nama: "Buku cerita", categoryId: "cat-book", deskripsi: "Buku masih utuh dan dapat dibaca dengan baik.", kondisi: "BAIK", kecamatan: "Tebet", barangDiinginkan: "Novel lain", menyetujuiKetentuan: "true" })) form.append(key, value);
    form.append("foto", new File([new Uint8Array([137, 80, 78, 71])], "nama-dari-klien.png", { type: "image/png" }));
    const response = await addItem(new Request("http://localhost/api/items", { method: "POST", body: form }));
    expect(response.status).toBe(201); expect(mocks.saveUpload).toHaveBeenCalledOnce(); expect(mocks.item.create).toHaveBeenCalled();
  });

  it("memuat katalog bertahap dengan kursor stabil", async () => {
    mocks.item.findMany.mockResolvedValueOnce([{ id: "catalog-item-1" }, { id: "catalog-item-2" }, { id: "catalog-item-3" }]).mockResolvedValueOnce([{ id: "catalog-item-3" }]);
    const first = await catalogItems(new Request("http://localhost/api/items?limit=2"));
    const firstBody = await first.json();
    expect(first.status).toBe(200); expect(firstBody.items).toHaveLength(2); expect(firstBody.hasMore).toBe(true); expect(firstBody.nextCursor).toBe("catalog-item-2");
    const next = await catalogItems(new Request(`http://localhost/api/items?limit=2&cursor=${firstBody.nextCursor}`));
    const nextBody = await next.json();
    expect(next.status).toBe(200); expect(nextBody.items.map((item: { id: string }) => item.id)).toEqual(["catalog-item-3"]); expect(nextBody.hasMore).toBe(false);
  });

  it("memoderasi item terlama dan mencatat alasan/keputusan", async () => {
    mocks.currentUser.mockResolvedValue({ ...actor, id: "admin-1", role: "ADMIN" });
    const response = await moderate(new Request("http://localhost/api/admin/moderation", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ keputusan: "setujui" }) }));
    expect(response.status).toBe(200); expect(mocks.tx.item.updateMany).toHaveBeenCalled(); expect(mocks.tx.adminLog.create).toHaveBeenCalled(); expect(mocks.recordAction).toHaveBeenCalled();
  });

  it("membuat pengajuan barter hanya dari barang tersedia milik pengaju", async () => {
    const response = await createRequest(new Request("http://localhost/api/requests", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ targetItemId: target.id, offeredItemId: offered.id, catatan: "Masih tersedia." }) }));
    expect(response.status).toBe(201); expect(mocks.tx.exchangeRequest.create).toHaveBeenCalled(); expect(mocks.tx.item.updateMany).toHaveBeenCalledTimes(2); expect(mocks.tx.notification.create).toHaveBeenCalled();
  });

  it("mencatat persetujuan COD dari salah satu pihak", async () => {
    mocks.exchangeRequest.findUnique.mockResolvedValue({ id: "exchange-1", requesterId: actor.id, ownerId: "owner-1", status: "DITERIMA", delivery: null });
    const response = await chooseDelivery(new Request("http://localhost/api/requests/exchange-1/delivery", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ metode: "COD", lokasiCod: "Taman Tebet", tanggalCod: "2030-06-01T10:00:00.000Z", waktuCod: "17:00" }) }), { params: Promise.resolve({ id: "exchange-1" }) });
    expect(response.status).toBe(200); expect(mocks.tx.exchangeDelivery.upsert).toHaveBeenCalled(); expect((await response.json()).disepakatiKeduaPihak).toBe(false);
  });

  it("mencatat persetujuan pengiriman manual dan ongkir di luar platform", async () => {
    mocks.exchangeRequest.findUnique.mockResolvedValue({ id: "exchange-1", requesterId: actor.id, ownerId: "owner-1", status: "DITERIMA", delivery: null });
    mocks.exchangeDelivery.upsert.mockResolvedValue({ exchangeRequestId: "exchange-1", metode: "PENGIRIMAN", pilihanPemohon: "PENGIRIMAN", pilihanPemilik: null });
    const response = await chooseDelivery(new Request("http://localhost/api/requests/exchange-1/delivery", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ metode: "PENGIRIMAN", alamatTujuan: "Jl. Melati No. 10, Tebet", ongkirDisepakati: 25000 }) }), { params: Promise.resolve({ id: "exchange-1" }) });
    expect(response.status).toBe(200); expect(mocks.tx.exchangeDelivery.upsert).toHaveBeenCalled(); expect((await response.json()).status).toBe("DITERIMA");
  });

  it("mencatat konfirmasi pertama dan menunggu pihak kedua", async () => {
    mocks.exchangeRequest.findUnique.mockResolvedValue({ id: "exchange-1", requesterId: actor.id, ownerId: "owner-1", targetItemId: target.id, status: "DIJADWALKAN", updatedAt: new Date("2026-01-01T00:00:00.000Z"), delivery: { metode: "COD" }, details: [{ offeredItemId: offered.id }], confirmations: [] });
    mocks.tx.item.updateMany.mockResolvedValue({ count: 2 });
    const response = await confirmExchange(new Request("http://localhost/api/requests/exchange-1/confirm", { method: "POST" }), { params: Promise.resolve({ id: "exchange-1" }) });
    expect(response.status).toBe(200); expect(mocks.tx.exchangeConfirmation.create).toHaveBeenCalled(); expect((await response.json()).status).toBe("MENUNGGU_KONFIRMASI");
  });

  it("menerima satu ulasan setelah pertukaran selesai", async () => {
    mocks.exchangeRequest.findUnique.mockResolvedValue({ id: "exchange-1", requesterId: actor.id, ownerId: "owner-1", status: "SELESAI" });
    const response = await createReview(new Request("http://localhost/api/reviews", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ exchangeRequestId: "exchange-1", revieweeId: "owner-1", rating: 5, ulasan: "Komunikasi baik dan barang sesuai." }) }));
    expect(response.status).toBe(201); expect(mocks.review.create).toHaveBeenCalled();
  });

  it("menolak pengguna biasa dari dashboard admin", async () => {
    const response = await adminDashboard(new Request("http://localhost/api/admin/dashboard"));
    expect(response.status).toBe(403);
  });

  it("mencegah pengguna mengubah barang milik orang lain", async () => {
    const response = await editItem(new Request("http://localhost/api/items/item-target", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "nonaktifkan" }) }), { params: Promise.resolve({ id: target.id }) });
    expect(response.status).toBe(404); expect(mocks.item.update).not.toHaveBeenCalled();
  });

  it("mengizinkan pemilik memperbaiki dan mengirim ulang barang yang ditolak", async () => {
    mocks.item.findUnique.mockResolvedValue({ ...target, userId: actor.id, status: "DITOLAK" });
    const response = await editItem(new Request("http://localhost/api/items/item-target", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ nama: "Buku cerita baru", deskripsi: "Buku telah diperbaiki dan kondisinya kini dijelaskan dengan lengkap.", barangDiinginkan: "Novel", kondisi: "BAIK" }) }), { params: Promise.resolve({ id: target.id }) });
    expect(response.status).toBe(200);
    expect((await response.json()).dikirimUlang).toBe(true);
    expect(mocks.tx.item.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: target.id }, data: expect.objectContaining({ status: "MENUNGGU_MODERASI", alasanPenolakan: null }) }));
  });

  it("menolak pembatalan setelah barang masuk pengiriman", async () => {
    mocks.exchangeRequest.findUnique.mockResolvedValue({ id: "exchange-1", requesterId: actor.id, ownerId: "owner-1", status: "DALAM_PENGIRIMAN", details: [] });
    const response = await updateRequest(new Request("http://localhost/api/requests/exchange-1", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "batalkan" }) }), { params: Promise.resolve({ id: "exchange-1" }) });
    expect(response.status).toBe(409);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });
});
