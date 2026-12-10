import { describe, expect, it, vi } from "vitest";
import { addMonth, computeUsage, creditUsage, grantExpiry, meterArrangement, parseLimitError, PLAN_CREDITS, type Usage } from "./plan-limits";

const now = new Date("2026-11-27T13:00:00Z");
const daysAgo = (d: number) => new Date(now.getTime() - d * 86400000);

describe("plan periods", () => {
  it("pro counts the last 7 days (rolling)", () => {
    const u = computeUsage("pro", [daysAgo(1), daysAgo(6.9), daysAgo(7.1), daysAgo(20)], now);
    expect(u.limit).toBe(15);
    expect(u.used).toBe(2);
    expect(u.resetsAt).toBe(new Date(daysAgo(6.9).getTime() + 7 * 86400000).toISOString());
  });
  it("free counts the calendar month in UTC", () => {
    const u = computeUsage("free", [new Date("2026-11-01T00:00:00Z"), new Date("2026-10-31T23:59:59Z"), daysAgo(2)], now);
    expect(u).toMatchObject({ limit: 3, used: 2, left: 1, resetsAt: "2026-12-01T00:00:00.000Z" });
  });
  it("studio counts the calendar month with 30", () => {
    const u = computeUsage("studio", [daysAgo(1), daysAgo(40)], now);
    expect(u).toMatchObject({ limit: 30, used: 1, left: 29, resetsAt: "2026-12-01T00:00:00.000Z" });
  });
});

describe("metering", () => {
  const full: Usage = { plan: "free", limit: 3, used: 3, left: 0, resetsAt: "2026-12-01T00:00:00.000Z" };
  it("blocks the AI call when the limit is reached", async () => {
    const run = vi.fn(async () => ({ ok: true }));
    const record = vi.fn(async () => {});
    const err = await meterArrangement({ usage: async () => full, record }, run).catch((e) => e);
    expect(parseLimitError(err)).toEqual({ plan: "free", limit: 3, resetsAt: full.resetsAt });
    expect(run).not.toHaveBeenCalled();
    expect(record).not.toHaveBeenCalled();
  });
  it("a failed AI call does not count", async () => {
    const record = vi.fn(async () => {});
    const usage = async () => ({ ...full, used: 0, left: 3 });
    await meterArrangement({ usage, record }, async () => ({ ok: false }));
    await expect(meterArrangement({ usage, record }, async () => { throw new Error("AI down"); })).rejects.toThrow("AI down");
    expect(record).not.toHaveBeenCalled();
    await meterArrangement({ usage, record }, async () => ({ ok: true }));
    expect(record).toHaveBeenCalledTimes(1);
  });
});

describe("paid arrangements that carry over", () => {
  const now = new Date("2026-12-10T12:00:00Z");
  const free = (n: number) => Array.from({ length: n }, (_, i) => new Date(Date.UTC(2026, 11, 1 + i)));
  const grant = (id: string, credits: number, used: number, expires: string) => ({ id, credits, used, expiresAt: new Date(expires) });
  it("uses the 3 free ones first, then the grant that expires soonest", () => {
    const g = [grant("later", 15, 0, "2027-12-01T00:00:00Z"), grant("sooner", 15, 2, "2027-06-01T00:00:00Z")];
    const a = creditUsage("pro", free(1), g, now);
    expect(a.grantToUse).toBe(null);
    expect(a.left).toBe(2 + 13 + 15);
    const b = creditUsage("pro", free(3), g, now);
    expect(b.grantToUse).toBe("sooner");
    expect(b.left).toBe(28);
  });
  it("keeps unused paid arrangements after the plan has ended", () => {
    const u = creditUsage("free", free(3), [grant("old", 15, 11, "2027-03-01T00:00:00Z")], now);
    expect(u.left).toBe(4);
    expect(u.grantToUse).toBe("old");
    expect(u.paidExpiresAt).toBe("2027-03-01T00:00:00.000Z");
  });
  it("drops expired grants and moves on from used-up ones", () => {
    const u = creditUsage("studio", free(3), [grant("expired", 30, 0, "2026-12-01T00:00:00Z"), grant("done", 15, 15, "2027-01-01T00:00:00Z"), grant("next", 30, 0, "2027-05-01T00:00:00Z")], now);
    expect(u.grantToUse).toBe("next");
    expect(u.left).toBe(30);
    expect(u.limit).toBe(3 + 15 + 30);
  });
  it("runs out when free and paid are both used", () => {
    const u = creditUsage("pro", free(3), [grant("g", 15, 15, "2027-05-01T00:00:00Z")], now);
    expect(u.left).toBe(0);
    expect(u.grantToUse).toBe(null);
  });
  it("gives each payment 12 months", () => {
    expect(grantExpiry(new Date("2026-12-10T08:53:16Z")).toISOString()).toBe("2027-12-10T08:53:16.000Z");
    expect(PLAN_CREDITS).toEqual({ pro: 15, studio: 30 });
  });
});

describe("free arrangements renew one month after use", () => {
  const now = new Date("2026-12-10T12:00:00Z");
  it("counts the last month, not the calendar month", () => {
    const used = [new Date("2026-11-12T09:00:00Z"), new Date("2026-11-28T09:00:00Z"), new Date("2026-12-02T09:00:00Z")];
    const u = creditUsage("free", used, [], now);
    expect(u.left).toBe(0);
    expect(u.resetsAt).toBe("2026-12-12T09:00:00.000Z");
    const later = creditUsage("free", used, [], new Date("2026-12-12T10:00:00Z"));
    expect(later.left).toBe(1);
  });
  it("one used more than a month ago is back", () => {
    const u = creditUsage("free", [new Date("2026-11-09T12:00:00Z")], [], now);
    expect(u.left).toBe(3);
  });
  it("handles short months", () => {
    expect(addMonth(new Date("2027-01-31T10:00:00Z")).toISOString()).toBe("2027-02-28T10:00:00.000Z");
    expect(addMonth(new Date("2026-12-10T12:00:00Z"), -1).toISOString()).toBe("2026-11-10T12:00:00.000Z");
  });
});
