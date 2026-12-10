import { z } from "zod";

/** Plans sold through Creem. Prices are set on the Creem products themselves. */
export const CREEM_PLANS = {
  pro: { name: "DriniArranges Pro", price: "€29.99", period: "week" },
  studio: { name: "DriniArranges Studio", price: "€59.99", period: "month" },
} as const;
export type CreemPlan = keyof typeof CREEM_PLANS;
/** Stored in the same billing columns as before; "sandbox" = Creem test mode. */
export type CreemEnvironment = "production" | "sandbox";

/** Test mode keys start with creem_test_; live keys with creem_. */
export function creemEnvironment(apiKey: string | undefined): CreemEnvironment {
  if (!apiKey || !apiKey.startsWith("creem_")) throw new Error("Payments are not configured");
  return apiKey.startsWith("creem_test_") ? "sandbox" : "production";
}
export function creemBase(environment: CreemEnvironment) {
  return environment === "sandbox" ? "https://test-api.creem.io" : "https://api.creem.io";
}

/** Test products created in the Creem dashboard (Dec 2026). Live products come from env vars at launch. */
const TEST_PRODUCTS: Record<CreemPlan, string> = { pro: "prod_1N7HK41knBzL9oBLwSpP4C", studio: "prod_784T8C7T8unR4qKXWIhP2i" };
export function planProducts(environment: CreemEnvironment, env: Record<string, string | undefined>): Record<CreemPlan, string> {
  const pro = env["CREEM_PRO_PRODUCT_ID"] ?? (environment === "sandbox" ? TEST_PRODUCTS.pro : undefined);
  const studio = env["CREEM_STUDIO_PRODUCT_ID"] ?? (environment === "sandbox" ? TEST_PRODUCTS.studio : undefined);
  if (!pro || !studio) throw new Error("Live plan products are not configured");
  return { pro, studio };
}
export function planForProduct(productId: string, products: Record<CreemPlan, string>): CreemPlan | null {
  return productId === products.pro ? "pro" : productId === products.studio ? "studio" : null;
}

/** Return URLs must stay on our own site (live domain, Lovable preview, or local dev). */
export function safeOrigin(value: string): string {
  const url = new URL(value);
  const host = url.hostname;
  const ok = (url.protocol === "https:" && (host === "driniarranges.app" || host === "www.driniarranges.app" || host.endsWith(".lovable.app") || host.endsWith(".lovableproject.com")))
    || (url.protocol === "http:" && (host === "localhost" || host === "127.0.0.1"));
  if (!ok) throw new Error("Unexpected return address");
  return url.origin;
}

const id = z.string().min(3).max(200);
const metadata = z.record(z.string(), z.unknown()).nullish();
const customer = z.object({ id, email: z.string().nullish() }).passthrough();
const ref = z.union([id, z.object({ id }).passthrough()]);
export const refId = (value: z.infer<typeof ref> | null | undefined) => (value == null ? null : typeof value === "string" ? value : value.id);

export const creemEventSchema = z.object({
  id,
  eventType: z.string().max(80),
  created_at: z.union([z.number(), z.string()]),
  object: z.object({
    id,
    object: z.string().optional(),
    status: z.string().optional(),
    mode: z.string().optional(),
    customer: z.union([customer, id]).nullish(),
    product: ref.nullish(),
    subscription: ref.nullish(),
    metadata,
    current_period_end_date: z.string().nullish(),
    order: z.object({ id, amount: z.number().optional(), amount_paid: z.number().optional(), currency: z.string().optional(), status: z.string().optional() }).passthrough().nullish(),
  }).passthrough(),
}).passthrough();
export type CreemEvent = z.infer<typeof creemEventSchema>;

export const SUBSCRIPTION_EVENTS = [
  "subscription.active", "subscription.paid", "subscription.trialing", "subscription.update", "subscription.scheduled_cancel",
  "subscription.past_due", "subscription.unpaid", "subscription.paused", "subscription.canceled", "subscription.expired",
] as const;

/** What a subscription event means for access. Past-due keeps access while Creem retries the card. */
export function accessFor(eventType: string, status: string | undefined, plan: CreemPlan): "free" | CreemPlan {
  if (eventType === "subscription.canceled" || eventType === "subscription.expired" || eventType === "subscription.paused") return "free";
  if (status === "canceled" || status === "expired" || status === "paused" || status === "unpaid") return "free";
  return plan;
}

/** Creem sends created_at in epoch milliseconds. */
export function eventTime(value: number | string): string {
  const date = typeof value === "number" ? new Date(value) : /^\d+$/.test(value) ? new Date(Number(value)) : new Date(value);
  if (Number.isNaN(date.getTime())) throw new Error("Invalid event time");
  return date.toISOString();
}

/** A test-mode event must never change a live account, and the other way round. */
export function modeMatches(mode: string | undefined, environment: CreemEnvironment) {
  if (!mode) return true;
  return environment === "sandbox" ? mode === "test" || mode === "sandbox" : mode === "prod" || mode === "live" || mode === "production";
}
