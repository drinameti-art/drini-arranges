import { z } from "zod";
import { accessFor, creemBase, eventTime, modeMatches, planForProduct, planProducts, refId, type CreemEnvironment, type CreemEvent, type CreemPlan } from "./creem-rules";
import { grantExpiry, PLAN_CREDITS } from "./plan-limits";
import type { Database } from "@/integrations/supabase/types";
type Product = Database["public"]["Tables"]["shop_products"]["Row"];
export type CreemConfig = { apiKey: string; environment: CreemEnvironment };

export async function creemRequest(config: CreemConfig, path: string, method = "GET", body?: unknown): Promise<unknown> {
  const response = await fetch(`${creemBase(config.environment)}${path}`, {
    method, headers: { "x-api-key": config.apiKey, "Content-Type": "application/json" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }), redirect: "manual", signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw new Error(`Creem request failed (${response.status})`); // never echo provider bodies or keys
  return response.json();
}

const checkoutSchema = z.object({ id: z.string(), checkout_url: z.string().url() }).passthrough();
function checkedCheckoutUrl(raw: string) {
  const url = new URL(raw);
  if (url.protocol !== "https:" || !(url.hostname === "creem.io" || url.hostname.endsWith(".creem.io"))) throw new Error("Unexpected checkout address");
  return url.href;
}

/** Subscription checkout. The account id travels in metadata, set here on the server so a browser can't claim someone else's plan. */
export async function createPlanCheckout(config: CreemConfig, userId: string, email: string, plan: CreemPlan, origin: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: profile, error } = await supabaseAdmin.from("profiles").select("plan").eq("id", userId).single();
  if (error) throw new Error("Could not read account");
  if (profile.plan !== "free") throw new Error("Use the customer portal for an existing subscription");
  const products = planProducts(config.environment, process.env);
  const checkout = checkoutSchema.parse(await creemRequest(config, "/v1/checkouts", "POST", {
    product_id: products[plan], request_id: `plan_${userId}_${Date.now()}`, units: 1,
    customer: { email }, success_url: `${origin}/pricing?checkout=done&plan=${plan}`,
    metadata: { app: "DriniArranges", kind: "plan", plan, user_id: userId },
  }));
  return checkedCheckoutUrl(checkout.checkout_url);
}

export async function customerPortal(config: CreemConfig, customerId: string) {
  const result = z.object({ customer_portal_link: z.string().url() }).passthrough().parse(await creemRequest(config, "/v1/customers/billing", "POST", { customer_id: customerId }));
  const url = new URL(result.customer_portal_link);
  if (url.protocol !== "https:" || !(url.hostname === "creem.io" || url.hostname.endsWith(".creem.io"))) throw new Error("Invalid portal URL");
  return url.href;
}

/** First event for a customer: remember which Creem customer belongs to this account (server only). */
async function linkCustomer(userId: string, customerId: string, environment: CreemEnvironment) {
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const { data: profile, error } = await db.from("profiles").select("paddle_customer_id,paddle_environment").eq("id", userId).single();
  if (error) throw new Error("Account unavailable");
  const same = profile.paddle_environment === environment && profile.paddle_customer_id === customerId;
  if (same) return;
  // Replace only an empty link, a link from the other mode, or a leftover Paddle test customer (ctm_…).
  const replaceable = !profile.paddle_customer_id || profile.paddle_environment !== environment || profile.paddle_customer_id.startsWith("ctm_");
  if (!replaceable) throw new Error("billing owner mismatch");
  const { error: saveError } = await db.from("profiles").update({ paddle_customer_id: customerId, paddle_environment: environment }).eq("id", userId);
  if (saveError) throw new Error("Could not link billing account");
}

async function userForCustomer(customerId: string, environment: CreemEnvironment) {
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const { data } = await db.from("profiles").select("id").eq("paddle_customer_id", customerId).eq("paddle_environment", environment).maybeSingle();
  return data?.id ?? null;
}

const uuid = z.string().uuid();
/** Subscription events carry the date on the object; a checkout carries it on its nested subscription. */
function renewalDate(event: CreemEvent): string | null {
  const own = event.object.current_period_end_date;
  if (own) return own;
  const sub = event.object.subscription;
  if (sub && typeof sub === "object") {
    const nested = (sub as Record<string, unknown>)["current_period_end_date"];
    if (typeof nested === "string" && !Number.isNaN(Date.parse(nested))) return nested;
  }
  return null;
}
const customerIdOf = (event: CreemEvent) => (typeof event.object.customer === "string" ? event.object.customer : event.object.customer?.id ?? null);

/** Subscription events (and plan checkouts) → the same idempotent billing function the database already has. */
export async function applyPlanEvent(event: CreemEvent, environment: CreemEnvironment): Promise<"applied" | "ignored" | string> {
  if (!modeMatches(event.object.mode, environment)) return "ignored";
  const products = planProducts(environment, process.env);
  const isCheckout = event.eventType === "checkout.completed";
  const subscriptionId = isCheckout ? refId(event.object.subscription) : event.object.id;
  const productId = refId(event.object.product);
  const customerId = customerIdOf(event);
  if (!subscriptionId || !productId || !customerId) return "ignored";
  const plan = planForProduct(productId, products);
  if (!plan) return "ignored"; // a shop product or something else
  const fromMetadata = uuid.safeParse(event.object.metadata?.["user_id"]);
  const userId = fromMetadata.success ? fromMetadata.data : await userForCustomer(customerId, environment);
  if (!userId) throw new Error("Account not found for subscription");
  await linkCustomer(userId, customerId, environment);
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const status = isCheckout ? "active" : event.object.status ?? "active";
  const { data, error } = await db.rpc("apply_paddle_billing", { p_payload: {
    event_id: `creem_${event.id}`, occurred_at: eventTime(event.created_at), user_id: userId, environment,
    customer_id: customerId, subscription_id: subscriptionId,
    plan: isCheckout ? plan : accessFor(event.eventType, event.object.status, plan),
    status, next_billed_at: renewalDate(event),
  } });
  if (error) throw new Error("Could not apply subscription event");
  // A successful payment adds its arrangements (15 Pro / 30 Studio), usable for 12 months.
  const paidWith = paymentTransaction(event);
  if (paidWith) await grantArrangements(userId, environment, paidWith, plan, eventTime(event.created_at));
  return String(data);
}

/** The Creem transaction that paid: the first payment (checkout) or a renewal (subscription.paid). */
function paymentTransaction(event: CreemEvent): string | null {
  const obj = event.object as Record<string, unknown>;
  if (event.eventType === "checkout.completed") {
    const order = obj["order"] as Record<string, unknown> | null | undefined;
    const tx = order?.["transaction"];
    return typeof tx === "string" ? tx : tx && typeof tx === "object" && typeof (tx as { id?: unknown }).id === "string" ? (tx as { id: string }).id : null;
  }
  if (event.eventType === "subscription.paid") {
    const last = obj["last_transaction"] as { id?: unknown } | null | undefined;
    if (last && typeof last.id === "string") return last.id;
    return typeof obj["last_transaction_id"] === "string" ? (obj["last_transaction_id"] as string) : null;
  }
  return null;
}

/** One grant per paying transaction; a repeat delivery or the second event for the same payment adds nothing. */
async function grantArrangements(userId: string, environment: CreemEnvironment, transactionId: string, plan: CreemPlan, paidAt: string) {
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const granted = new Date(paidAt);
  const { error } = await db.from("arrangement_credit_grants").upsert({
    user_id: userId, environment, source_id: transactionId, plan, credits: PLAN_CREDITS[plan],
    granted_at: granted.toISOString(), expires_at: grantExpiry(granted).toISOString(),
  }, { onConflict: "environment,source_id", ignoreDuplicates: true });
  if (error) throw new Error("Could not add arrangements");
}

/** A refunded payment's unused arrangements end now; ones already used stay counted. */
export async function applyRefund(event: CreemEvent, environment: CreemEnvironment) {
  if (!modeMatches(event.object.mode, environment)) return "ignored";
  const tx = (event.object as Record<string, unknown>)["transaction"];
  const transactionId = typeof tx === "string" ? tx : tx && typeof tx === "object" && typeof (tx as { id?: unknown }).id === "string" ? (tx as { id: string }).id : null;
  if (!transactionId) return "ignored";
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const { error } = await db.from("arrangement_credit_grants").update({ expires_at: new Date().toISOString() }).eq("environment", environment).eq("source_id", transactionId);
  if (error) throw new Error("Could not apply refund");
  return "applied";
}

/** One Creem one-time product per shop sheet and price, created on first purchase and remembered. */
export async function ensureSheetProduct(config: CreemConfig, product: Product) {
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const scope = () => db.from("shop_price_catalog").select("price_id").eq("product_id", product.id).eq("environment", config.environment).eq("amount_cents", product.price_cents);
  const { data: cached, error } = await scope().maybeSingle();
  if (error) throw new Error("Catalog unavailable");
  if (cached?.price_id) return cached.price_id;
  const token = crypto.randomUUID();
  const { data: claimed } = await db.rpc("claim_sheet_price", { p_product: product.id, p_environment: config.environment, p_amount: product.price_cents, p_token: token });
  if (!claimed) throw new Error("Checkout busy; try again shortly");
  try {
    const created = z.object({ id: z.string() }).passthrough().parse(await creemRequest(config, "/v1/products", "POST", {
      name: product.title, description: (product.subtitle || `${product.title}: sheet music PDF`).slice(0, 500),
      price: product.price_cents, currency: "EUR", billing_type: "onetime",
    }));
    const { error: saved } = await db.from("shop_price_catalog").update({ price_id: created.id, lease_until: null }).eq("product_id", product.id).eq("environment", config.environment).eq("amount_cents", product.price_cents).eq("lease_token", token);
    if (saved) throw new Error("Catalog unavailable");
    return created.id;
  } catch (error) {
    await db.from("shop_price_catalog").update({ lease_until: null }).eq("product_id", product.id).eq("environment", config.environment).eq("amount_cents", product.price_cents).eq("lease_token", token);
    throw error;
  }
}

/** Shop checkout: a durable server-side snapshot is saved first; only a signed webhook that matches it grants the download. */
export async function createSheetCheckout(config: CreemConfig, product: Product, userId: string, email: string, origin: string) {
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const creemProduct = await ensureSheetProduct(config, product);
  const checkout = checkoutSchema.parse(await creemRequest(config, "/v1/checkouts", "POST", {
    product_id: creemProduct, request_id: `sheet_${product.id}_${userId}_${Date.now()}`, units: 1,
    customer: { email }, success_url: `${origin}/shop/${encodeURIComponent(product.slug)}?bought=${product.id}`,
    metadata: { app: "DriniArranges", kind: "sheet", product_id: product.id, user_id: userId },
  }));
  const { error } = await db.from("shop_checkouts").insert({ transaction_id: checkout.id, product_id: product.id, user_id: userId, price_id: creemProduct, customer_id: "creem", amount_cents: product.price_cents, currency: product.currency, environment: config.environment });
  if (error) throw new Error("Checkout unavailable");
  return checkedCheckoutUrl(checkout.checkout_url);
}

export async function applySheetCheckout(event: CreemEvent, environment: CreemEnvironment) {
  if (!modeMatches(event.object.mode, environment)) return "ignored";
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const { data: checkout, error } = await db.from("shop_checkouts").select("*").eq("transaction_id", event.object.id).maybeSingle();
  if (error || !checkout) throw new Error("Order unavailable");
  const meta = event.object.metadata ?? {};
  const order = event.object.order;
  const matches = checkout.environment === environment && meta["kind"] === "sheet" && meta["user_id"] === checkout.user_id && meta["product_id"] === checkout.product_id
    && refId(event.object.product) === checkout.price_id && (event.object.status ?? "completed") === "completed"
    && (!order?.currency || order.currency.toUpperCase() === checkout.currency);
  if (!matches) throw new Error("Order mismatch");
  const amount = order?.amount_paid ?? order?.amount ?? checkout.amount_cents;
  if (!Number.isSafeInteger(amount) || amount < 1) throw new Error("Invalid amount");
  const { error: inserted } = await db.from("shop_purchases").upsert({ user_id: checkout.user_id, product_id: checkout.product_id, paddle_transaction_id: checkout.transaction_id, amount_cents: amount, currency: checkout.currency, environment }, { onConflict: "paddle_transaction_id", ignoreDuplicates: true });
  if (inserted) throw new Error("Purchase unavailable");
  return "applied";
}
