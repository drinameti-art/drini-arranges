import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { paddleEnvironment } from "./paddle-rules";
import { sheetMetadata, MAX_PDF_BYTES, DOWNLOAD_SECONDS, browserStorageUrl } from "./shop-rules";

const productInput = z.object({ product_id: z.string().uuid() });

export const listShopProducts = createServerFn({ method: "GET" })
  .handler(async () => {
    const { createClient } = await import("@supabase/supabase-js");
    const url = process.env["SUPABASE_URL"];
    const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
    if (!url || !key) throw new Error("Shop unavailable");
    const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: (input, init) => {
      const h = new Headers(init?.headers);
      if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
      h.set("apikey", key); return fetch(input, { ...init, headers: h });
    } } });
    const { data, error } = await db.from("shop_products").select("id,slug,title,subtitle,description,ensemble,level,pages,price_cents,currency,rights,licence_note,preview_path").eq("published", true).order("created_at", { ascending: false });
    if (error) throw new Error("Shop unavailable");
    // Workspace public buckets are blocked: serve only published, watermarked previews with expiring links.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    return await Promise.all((data ?? []).map(async (row) => {
      const { data: preview } = await supabaseAdmin.storage.from("sheet-previews").createSignedUrl(String(row.preview_path), 3600);
      // an optional listening preview (the first bars, saved next to the preview PDF when made from a Drini score)
      const { data: listen } = await supabaseAdmin.storage.from("sheet-previews").createSignedUrl(String(row.preview_path).replace(/preview\.pdf$/, "preview.abc"), 3600);
      return { listenUrl: listen?.signedUrl ? browserStorageUrl(listen.signedUrl, import.meta.env['VITE_SUPABASE_URL']) : "", id: String(row.id), slug: String(row.slug), title: String(row.title), subtitle: String(row.subtitle), description: String(row.description), ensemble: String(row.ensemble), level: String(row.level), pages: Number(row.pages), price_cents: Number(row.price_cents), currency: String(row.currency), rights: String(row.rights), licence_note: String(row.licence_note), previewUrl: preview?.signedUrl ? browserStorageUrl(preview.signedUrl, import.meta.env['VITE_SUPABASE_URL']) : "" };
    }));
  });

export const getShopAccount = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const environment = paddleEnvironment(process.env["PADDLE_ENV"]);
    const { data: admin } = await context.supabase.rpc("has_role", { user_id: context.userId, role: "admin" });
    const { data: purchases, error } = await context.supabase.from("shop_purchases").select("product_id").eq("user_id", context.userId).eq("environment", environment);
    if (error) throw new Error("Purchases unavailable");
    return { admin: admin === true, purchasedIds: (purchases ?? []).map((p) => p.product_id) };
  });

export const createSheetCheckout = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => productInput.parse(input))
  .handler(async ({ data, context }) => {
    try {
      const environment = paddleEnvironment(process.env["PADDLE_ENV"]);
      const apiKey = process.env["PADDLE_API_KEY"];
      const clientToken = process.env["PADDLE_CLIENT_TOKEN"];
      if (!apiKey || !clientToken || !process.env["PADDLE_WEBHOOK_SECRET"]) return { ok: false as const, reason: "unconfigured" as const };
      const { data: auth } = await context.supabase.auth.getUser();
      if (!auth.user?.email || auth.user.id !== context.userId) throw new Error("Account unavailable");
      const { data: product, error } = await context.supabase.from("shop_products").select("*").eq("id", data.product_id).eq("published", true).single();
      if (error || !product) throw new Error("Product unavailable");
      const { data: owned } = await context.supabase.from("shop_purchases").select("id").eq("user_id", context.userId).eq("product_id", product.id).eq("environment", environment).limit(1);
      if (owned?.length) return { ok: false as const, reason: "owned" as const };
      const { createSheetTransaction } = await import("./shop.server");
      const transactionId = await createSheetTransaction({ environment, apiKey }, product, context.userId, auth.user.email);
      return { ok: true as const, transactionId, clientToken, environment, email: auth.user.email, userId: context.userId };
    } catch { return { ok: false as const, reason: "failed" as const }; }
  });

export const getSheetDownload = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => productInput.parse(input))
  .handler(async ({ data, context }) => {
    const environment = paddleEnvironment(process.env["PADDLE_ENV"]);
    const { data: admin } = await context.supabase.rpc("has_role", { user_id: context.userId, role: "admin" });
    const { data: purchase, error } = await context.supabase.from("shop_purchases").select("id").eq("user_id", context.userId).eq("product_id", data.product_id).eq("environment", environment).limit(1);
    if (error || (!admin && !purchase?.length)) throw new Error("Purchase required");
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { data: product } = await db.from("shop_products").select("pdf_path,slug").eq("id", data.product_id).single();
    if (!product) throw new Error("PDF unavailable");
    const { data: link, error: linkError } = await db.storage.from("sheet-music").createSignedUrl(product.pdf_path, DOWNLOAD_SECONDS, { download: `${product.slug}.pdf` });
    if (linkError || !link) throw new Error("PDF unavailable");
    if (purchase?.length) await db.from("shop_purchases").update({ downloaded_at: new Date().toISOString() }).eq("user_id", context.userId).eq("product_id", data.product_id).is("downloaded_at", null);
    return { url: browserStorageUrl(link.signedUrl, import.meta.env['VITE_SUPABASE_URL']) };
  });

export const listSheetPurchases = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const environment = paddleEnvironment(process.env["PADDLE_ENV"]);
    const { data: purchases, error } = await context.supabase.from("shop_purchases").select("*").eq("user_id", context.userId).eq("environment", environment).order("created_at", { ascending: false });
    if (error) throw new Error("Purchases unavailable");
    if (!purchases?.length) return [];
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { data: products } = await db.from("shop_products").select("id,title,ensemble,level,pages").in("id", purchases.map((p) => p.product_id));
    return purchases.map((purchase) => ({ ...purchase, product: products?.find((p) => p.id === purchase.product_id) ?? null }));
  });

export const listAdminSheets = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: admin } = await context.supabase.rpc("has_role", { user_id: context.userId, role: "admin" });
    if (!admin) throw new Error("Admin required");
    const { data, error } = await context.supabase.from("shop_products").select("*").order("created_at", { ascending: false });
    if (error) throw new Error("Products unavailable");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    return await Promise.all((data ?? []).map(async (product) => {
      const { data: preview } = await supabaseAdmin.storage.from("sheet-previews").createSignedUrl(product.preview_path, 3600);
      return { ...product, previewUrl: preview?.signedUrl ? browserStorageUrl(preview.signedUrl, import.meta.env['VITE_SUPABASE_URL']) : "" };
    }));
  });

export const uploadSheetProduct = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => {
    if (!(input instanceof FormData)) throw new Error("Invalid upload");
    return input;
  })
  .handler(async ({ data, context }) => {
    const { data: admin } = await context.supabase.rpc("has_role", { user_id: context.userId, role: "admin" });
    if (!admin) throw new Error("Admin required");
    const metadata = sheetMetadata.parse(JSON.parse(String(data.get("metadata"))));
    const file = data.get("pdf");
    const scoreAbc = data.get("abc");
    if (!(file instanceof File) || file.size > MAX_PDF_BYTES || file.size === 0) throw new Error("Invalid PDF");
    const { stampSheetPdf } = await import("./shop-pdf.server");
    const stamped = await stampSheetPdf(new Uint8Array(await file.arrayBuffer()));
    const id = crypto.randomUUID();
    const slug = `${metadata.title.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 100) || "sheet"}-${id.slice(0, 8)}`;
    const pdf_path = `${id}/score.pdf`, preview_path = `${id}/preview.pdf`;
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    try {
      const { error: pdfError } = await db.storage.from("sheet-music").upload(pdf_path, stamped.full, { contentType: "application/pdf" });
      if (pdfError) throw new Error("Upload failed");
      const { error: previewError } = await db.storage.from("sheet-previews").upload(preview_path, stamped.preview, { contentType: "application/pdf" });
      if (previewError) throw new Error("Preview failed");
      // from a Drini score: the first 8 bars as a listening preview (never the whole piece)
      if (typeof scoreAbc === "string" && scoreAbc.length > 0 && scoreAbc.length <= 300000) {
        const { excerptAbc } = await import("./abc-reflow");
        const excerpt = excerptAbc(scoreAbc, 8);
        if (excerpt) await db.storage.from("sheet-previews").upload(`${id}/preview.abc`, new Blob([excerpt], { type: "text/plain" }), { contentType: "text/plain; charset=utf-8" });
      }
      const { error } = await db.from("shop_products").insert({ id, slug, ...metadata, pdf_path, preview_path, pages: stamped.pages });
      if (error) throw new Error("Product unavailable");
      return { id, slug };
    } catch (error) {
      await db.storage.from("sheet-music").remove([pdf_path]);
      await db.storage.from("sheet-previews").remove([preview_path, `${id}/preview.abc`]);
      throw error;
    }
  });

export const updateSheetProduct = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ product_id: z.string().uuid(), metadata: sheetMetadata }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: admin } = await context.supabase.rpc("has_role", { user_id: context.userId, role: "admin" });
    if (!admin) throw new Error("Admin required");
    const { error } = await context.supabase.from("shop_products").update(data.metadata).eq("id", data.product_id);
    if (error) throw new Error("Update failed");
    return { ok: true };
  });