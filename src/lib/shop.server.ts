import { entity, list, type PaddleConfig } from "./paddle.server";
import { matchesSheetCheckout, type SheetEvent } from "./shop-rules";
import type { Database } from "@/integrations/supabase/types";
type Product = Database["public"]["Tables"]["shop_products"]["Row"];

export async function ensureSheetPrice(config: PaddleConfig, product: Product) {
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const scope = () => db.from("shop_price_catalog").select("price_id").eq("product_id", product.id).eq("environment", config.environment).eq("amount_cents", product.price_cents);
  const { data: cached, error } = await scope().maybeSingle();
  if (error) throw new Error("Catalog unavailable");
  if (cached?.price_id) return cached.price_id;
  const token = crypto.randomUUID();
  const { data: claimed } = await db.rpc("claim_sheet_price", { p_product: product.id, p_environment: config.environment, p_amount: product.price_cents, p_token: token });
  if (!claimed) throw new Error("Checkout busy; try again shortly");
  try {
    const products = await list(config, "/products?status=active&per_page=200");
    const paddleProduct = products.find((p) => p.custom_data?.["kind"] === "sheet" && p.custom_data["product_id"] === product.id) ?? await entity(config, "/products", "POST", {
      name: product.title, description: product.subtitle || product.title, tax_category: "digital-goods", custom_data: { kind: "sheet", product_id: product.id },
    });
    const prices = await list(config, `/prices?product_id=${encodeURIComponent(paddleProduct.id)}&status=active&per_page=200`);
    const price = prices.find((p) => !p.billing_cycle && p.unit_price?.amount === String(product.price_cents) && p.unit_price.currency_code === "EUR" && p.tax_mode === "account_setting") ?? await entity(config, "/prices", "POST", {
      product_id: paddleProduct.id, name: product.title, description: "Sheet music PDF — one-time purchase", unit_price: { amount: String(product.price_cents), currency_code: "EUR" }, billing_cycle: null, tax_mode: "account_setting", quantity: { minimum: 1, maximum: 1 }, custom_data: { kind: "sheet", product_id: product.id },
    });
    const { error: saved } = await db.from("shop_price_catalog").update({ price_id: price.id, lease_until: null }).eq("product_id", product.id).eq("environment", config.environment).eq("amount_cents", product.price_cents).eq("lease_token", token);
    if (saved) throw new Error("Catalog unavailable");
    if (config.environment === "production") await db.from("shop_products").update({ paddle_price_id: price.id }).eq("id", product.id).eq("price_cents", product.price_cents);
    return price.id;
  } catch (error) {
    await db.from("shop_price_catalog").update({ lease_until: null }).eq("product_id", product.id).eq("environment", config.environment).eq("amount_cents", product.price_cents).eq("lease_token", token);
    throw error;
  }
}

export async function createSheetTransaction(config: PaddleConfig, product: Product, userId: string, email: string) {
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const priceId = await ensureSheetPrice(config, product);
  const customers = await list(config, `/customers?email=${encodeURIComponent(email)}&status=active&per_page=200`);
  const customer = customers.find((c) => c.email?.toLowerCase() === email.toLowerCase()) ?? await entity(config, "/customers", "POST", { email, custom_data: { user_id: userId } });
  const transaction = await entity(config, "/transactions", "POST", { items: [{ price_id: priceId, quantity: 1 }], customer_id: customer.id, collection_mode: "automatic", custom_data: { kind: "sheet", product_id: product.id, user_id: userId } });
  const { error } = await db.from("shop_checkouts").insert({ transaction_id: transaction.id, product_id: product.id, user_id: userId, price_id: priceId, customer_id: customer.id, amount_cents: product.price_cents, currency: product.currency, environment: config.environment });
  if (error) throw new Error("Checkout unavailable");
  return transaction.id;
}

/** Called only after raw-body signature verification; match the durable server-created order. */
export async function applySheetEvent(event: SheetEvent, environment: string) {
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const { data: checkout, error } = await db.from("shop_checkouts").select("*").eq("transaction_id", event.data.id).maybeSingle();
  if (error || !checkout) throw new Error("Order unavailable");
  if (!matchesSheetCheckout(event, checkout, environment)) throw new Error("Order mismatch");
  const amount = Number(event.data.details.totals.total);
  if (!Number.isSafeInteger(amount) || amount < 1) throw new Error("Invalid amount");
  const { error: inserted } = await db.from("shop_purchases").upsert({ user_id: checkout.user_id, product_id: checkout.product_id, paddle_transaction_id: checkout.transaction_id, amount_cents: amount, currency: checkout.currency, environment }, { onConflict: "paddle_transaction_id", ignoreDuplicates: true });
  if (inserted) throw new Error("Purchase unavailable");
}