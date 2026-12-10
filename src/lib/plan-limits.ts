// Plan limits for new arrangements. Pure rules, shared by the server check and its tests.
export type Plan = "free" | "pro" | "studio";
export const PLAN_LIMITS: Record<Plan, number> = { free: 3, pro: 15, studio: 30 };
const WEEK = 7 * 24 * 60 * 60 * 1000;

export type Usage = {
  plan: Plan; limit: number; used: number; left: number; resetsAt: string; unlimited?: boolean;
  /** Paid arrangements still available (all unexpired grants), and when the oldest of them runs out. */
  paidLeft?: number; paidExpiresAt?: string | null;
};
/** Stand-in number for accounts without limits (JSON has no Infinity). */
export const UNLIMITED = 9999;

export function toPlan(p: unknown): Plan {
  return p === "pro" || p === "studio" ? p : "free";
}

/** Start of the counting window: rolling 7 days for pro, the calendar month (UTC) otherwise. */
export function periodStart(plan: Plan, now: Date): Date {
  if (plan === "pro") return new Date(now.getTime() - WEEK);
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}

/** Usage from the arrangement times inside the window (any order). */
export function computeUsage(plan: Plan, times: Date[], now: Date): Usage {
  const start = periodStart(plan, now).getTime();
  const inWindow = times.map((d) => d.getTime()).filter((t) => t >= start && t <= now.getTime()).sort((a, b) => a - b);
  const limit = PLAN_LIMITS[plan];
  const used = inWindow.length;
  let resets: number;
  if (plan === "pro") {
    // the next arrangement frees up 7 days after the oldest one in the window
    resets = (inWindow[0] ?? now.getTime()) + WEEK;
  } else {
    resets = Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1);
  }
  return { plan, limit, used, left: Math.max(0, limit - used), resetsAt: new Date(resets).toISOString() };
}

/** Arrangements each successful payment adds; each payment's arrangements stay usable for 12 months. */
export const PLAN_CREDITS: Record<"pro" | "studio", number> = { pro: 15, studio: 30 };
export const FREE_MONTHLY = PLAN_LIMITS.free;
export function grantExpiry(grantedAt: Date): Date {
  const d = new Date(grantedAt.getTime());
  d.setUTCFullYear(d.getUTCFullYear() + 1);
  return d;
}

export type CreditGrant = { id: string; credits: number; expiresAt: Date; used: number };
/** The same moment one month later (31 Jan → 28/29 Feb, never spilling into March). */
export function addMonth(d: Date, months = 1): Date {
  const day = d.getUTCDate();
  const r = new Date(d.getTime());
  r.setUTCDate(1);
  r.setUTCMonth(r.getUTCMonth() + months);
  const last = new Date(Date.UTC(r.getUTCFullYear(), r.getUTCMonth() + 1, 0)).getUTCDate();
  r.setUTCDate(Math.min(day, last));
  return r;
}
/** Start of the rolling free window: one month before now. */
export function freeWindowStart(now: Date): Date { return addMonth(now, -1); }

/**
 * Free arrangements (3, each renewed one month after it was used) are used first; after that, paid arrangements from the grant
 * that expires soonest. Unused paid arrangements carry over until their grant expires, whether or not the
 * subscription is renewed. `freeTimes` = this account's arrangements that used no grant.
 */
export function creditUsage(plan: Plan, freeTimes: Date[], grants: CreditGrant[], now: Date): Usage & { grantToUse: string | null } {
  const start = freeWindowStart(now).getTime();
  const inWindow = freeTimes.map((d) => d.getTime()).filter((t) => t > start && t <= now.getTime()).sort((a, b) => a - b);
  const freeUsed = Math.min(FREE_MONTHLY, inWindow.length);
  const freeLeft = FREE_MONTHLY - freeUsed;
  // the next free arrangement comes back one month after the oldest one in the window
  const freeBack = inWindow.length ? addMonth(new Date(inWindow[0]!)) : addMonth(now);
  const live = grants.filter((g) => g.expiresAt.getTime() > now.getTime()).sort((a, b) => a.expiresAt.getTime() - b.expiresAt.getTime());
  const remaining = (g: CreditGrant) => Math.max(0, g.credits - g.used);
  const paidLeft = live.reduce((n, g) => n + remaining(g), 0);
  const paidTotal = live.reduce((n, g) => n + g.credits, 0);
  const next = live.find((g) => remaining(g) > 0) ?? null;
  return {
    plan,
    limit: FREE_MONTHLY + paidTotal,
    used: freeUsed + (paidTotal - paidLeft),
    left: freeLeft + paidLeft,
    resetsAt: freeBack.toISOString(),
    paidLeft,
    paidExpiresAt: next ? next.expiresAt.toISOString() : null,
    grantToUse: freeLeft > 0 ? null : next?.id ?? null,
  };
}

export const LIMIT_REACHED = "LIMIT_REACHED";

/** Error text the client can read back: LIMIT_REACHED:{plan,limit,resetsAt}. */
export function limitError(u: Usage) {
  const e = new Error(`${LIMIT_REACHED}:${JSON.stringify({ plan: u.plan, limit: u.limit, resetsAt: u.resetsAt })}`);
  (e as Error & { code?: string }).code = LIMIT_REACHED;
  return e;
}

export function parseLimitError(err: unknown): Pick<Usage, "plan" | "limit" | "resetsAt"> | null {
  const msg = err instanceof Error ? err.message : typeof err === "string" ? err : "";
  const i = msg.indexOf(`${LIMIT_REACHED}:`);
  if (i < 0) return null;
  try { return JSON.parse(msg.slice(i + LIMIT_REACHED.length + 1)); } catch { return null; }
}

/** Check the limit, run the AI, and count it only when it succeeded. */
export async function meterArrangement<T extends { ok: boolean }>(
  deps: { usage: () => Promise<Usage>; record: () => Promise<void> },
  run: () => Promise<T>,
): Promise<T> {
  const u = await deps.usage();
  if (u.left <= 0) throw limitError(u);
  const res = await run();
  if (res.ok) await deps.record();
  return res;
}
