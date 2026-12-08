import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";

const mocks = vi.hoisted(() => ({ queryRaw: vi.fn(), deleteMany: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ db: () => ({ $queryRaw: mocks.queryRaw, rateLimitBucket: { deleteMany: mocks.deleteMany } }) }));

import { enforceRateLimit } from "@/lib/rate-limit";

describe("enforceRateLimit", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(Math, "random").mockReturnValue(0.9);
    mocks.deleteMany.mockResolvedValue({ count: 0 });
  });
  afterEach(() => vi.restoreAllMocks());

  it("counts requests by IP and a hashed identity bucket", async () => {
    mocks.queryRaw.mockResolvedValue([{ hits: 1, expiresAt: new Date(Date.now() + 60_000) }]);
    const result = await enforceRateLimit(new Request("http://localhost/api/auth/login", { headers: { "x-forwarded-for": "203.0.113.8" } }), "login", 8, 60_000, "raka@example.test");
    expect(result.allowed).toBe(true);
    expect(mocks.queryRaw).toHaveBeenCalledTimes(2);
  });

  it("menolak percobaan ketika batas identitas tercapai", async () => {
    mocks.queryRaw.mockResolvedValueOnce([{ hits: 1, expiresAt: new Date(Date.now() + 60_000) }]).mockResolvedValueOnce([{ hits: 5, expiresAt: new Date(Date.now() + 60_000) }]);
    const result = await enforceRateLimit(new Request("http://localhost/api/auth/login"), "login", 4, 60_000, "raka@example.test");
    expect(result.allowed).toBe(false);
    if (!result.allowed) expect(result.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("memakai pembatas lokal sementara jika tabel database belum tersedia", async () => {
    mocks.queryRaw.mockRejectedValue(new Error("table does not exist"));
    const scope = `fallback-${randomUUID()}`;
    const request = new Request("http://localhost/api/auth/login", { headers: { "x-forwarded-for": "203.0.113.55" } });

    const first = await enforceRateLimit(request, scope, 1, 60_000);
    const second = await enforceRateLimit(request, scope, 1, 60_000);

    expect(first.allowed).toBe(true);
    expect(second.allowed).toBe(false);
  });
});
