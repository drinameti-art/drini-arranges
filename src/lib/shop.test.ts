import { beforeEach, describe, expect, it, vi } from "vitest";
import { createHmac } from "node:crypto";
import { PDFDocument, StandardFonts, degrees } from "pdf-lib";
import { stampSheetPdf } from "./shop-pdf.server";
import { DOWNLOAD_SECONDS, sheetMetadata, sheetEventSchema, matchesSheetCheckout, browserStorageUrl } from "./shop-rules";
import { verifyPaddleSignature } from "./paddle-signature.server";
import { applySheetEvent } from "./shop.server";
import { loginDestination } from "./paddle-rules";

const mock = vi.hoisted(() => ({ from: vi.fn(), upsert: vi.fn(), checkout: null as unknown }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: mock }));
const productId = "11111111-1111-4111-8111-111111111111";
const userId = "22222222-2222-4222-8222-222222222222";
const checkout = { transaction_id: `txn_${"a".repeat(26)}`, user_id: userId, product_id: productId, customer_id: "ctm_test", price_id: "pri_test", currency: "EUR", environment: "production", amount_cents: 999 };
const event = sheetEventSchema.parse({ event_type: "transaction.completed", data: { id: checkout.transaction_id, status: "completed", customer_id: checkout.customer_id, currency_code: "EUR", custom_data: { kind: "sheet", product_id: productId, user_id: userId }, items: [{ price: { id: checkout.price_id }, quantity: 1 }], details: { totals: { total: "999" } } } });
const metadata = { title: "Original study", subtitle: "", description: "", ensemble: "Solo piano", level: "Easy", price_cents: 999, rights: "original", licence_note: "", published: true };

describe("sheet permissions and payment matching", () => {
  beforeEach(() => {
    vi.clearAllMocks(); mock.checkout = checkout;
    const chain = { select: () => chain, eq: () => chain, maybeSingle: async () => ({ data: mock.checkout, error: null }), upsert: mock.upsert };
    mock.from.mockReturnValue(chain); mock.upsert.mockResolvedValue({ error: null });
  });
  it("only accepts completed one-time sheet transactions", () => {
    expect(sheetEventSchema.safeParse({ ...event, data: { ...event.data, status: "paid" } }).success).toBe(false);
    expect(sheetEventSchema.safeParse({ ...event, data: { ...event.data, custom_data: { ...event.data.custom_data, kind: "subscription" } } }).success).toBe(false);
  });
  it("matches the server-created transaction, account, product, customer, price and environment", () => {
    expect(matchesSheetCheckout(event, checkout, "production")).toBe(true);
    for (const key of ["transaction_id", "user_id", "product_id", "customer_id", "price_id", "currency", "environment"] as const) expect(matchesSheetCheckout(event, { ...checkout, [key]: "wrong" }, "production")).toBe(false);
  });
  it("a signed event inserts a purchase using the server snapshot and ignores duplicate transaction ids", async () => {
    await applySheetEvent(event, "production");
    expect(mock.upsert).toHaveBeenCalledWith({ user_id: userId, product_id: productId, paddle_transaction_id: checkout.transaction_id, amount_cents: 999, currency: "EUR", environment: "production" }, { onConflict: "paddle_transaction_id", ignoreDuplicates: true });
  });
  it("does not grant ownership for an unrecognized transaction", async () => {
    mock.checkout = null;
    await expect(applySheetEvent(event, "production")).rejects.toThrow("Order unavailable");
    expect(mock.upsert).not.toHaveBeenCalled();
  });
  it("sandbox events cannot grant production downloads", async () => {
    await expect(applySheetEvent(event, "sandbox")).rejects.toThrow("Order mismatch");
    expect(mock.upsert).not.toHaveBeenCalled();
  });
  it("rejects forged user metadata before inserting a purchase", async () => {
    await expect(applySheetEvent({ ...event, data: { ...event.data, custom_data: { ...event.data.custom_data, user_id: productId } } }, "production")).rejects.toThrow("Order mismatch");
    expect(mock.upsert).not.toHaveBeenCalled();
  });
  it("verifies the raw sheet transaction body and rejects tampering", () => {
    const body = JSON.stringify(event); const now = Date.now(); const ts = Math.floor(now / 1000); const key = "public-test-fixture";
    const signature = `ts=${ts};h1=${createHmac("sha256", key).update(`${ts}:${body}`).digest("hex")}`;
    expect(verifyPaddleSignature(body, signature, key, now)).toBe(true);
    expect(verifyPaddleSignature(`${body} `, signature, key, now)).toBe(false);
  });
  it("requires a licence note to publish licensed work", () => {
    expect(sheetMetadata.safeParse({ ...metadata, rights: "licensed" }).success).toBe(false);
    expect(sheetMetadata.safeParse({ ...metadata, rights: "licensed", licence_note: "Permission from the composer" }).success).toBe(true);
  });
  it("keeps downloads valid for five minutes", () => expect(DOWNLOAD_SECONDS).toBe(300));
  it("returns shop sign-ins to an app-owned page", () => {
    expect(loginDestination("/shop")).toBe("/shop"); expect(loginDestination("/purchases")).toBe("/purchases");
    expect(loginDestination("//untrusted.example")).toBe("/scores");
  });
  it("uses browser-reachable storage URLs while preserving the signed query", () => expect(browserStorageUrl("http://internal/storage/v1/object/sign/sheet-music/test.pdf?token=fixture", "https://app.example/backend")).toBe("https://app.example/backend/storage/v1/object/sign/sheet-music/test.pdf?token=fixture"));
});

describe("PDF delivery", () => {
  it("preserves every page and existing content, adds a safe bottom margin and exposes only the first two pages in the preview", async () => {
    const source = await PDFDocument.create(); const font = await source.embedFont(StandardFonts.Helvetica);
    for (let i = 0; i < 3; i++) { const page = source.addPage([595, 842]); page.drawText(`Existing music and footer ${i}`, { x: 40, y: 18, font }); }
    const stamped = await stampSheetPdf(await source.save());
    const full = await PDFDocument.load(stamped.full); const preview = await PDFDocument.load(stamped.preview);
    expect(stamped.pages).toBe(3); expect(full.getPageCount()).toBe(3); expect(preview.getPageCount()).toBe(2);
    for (const page of full.getPages()) { expect(page.getHeight()).toBe(878); expect(page.getWidth()).toBe(595); }
  });
  it("normalizes rotated pages while keeping the footer in the bottom margin", async () => {
    const source = await PDFDocument.create(); const page = source.addPage([595, 842]); page.drawText("Rotated score"); page.setRotation(degrees(90));
    const stamped = await stampSheetPdf(await source.save()); const full = await PDFDocument.load(stamped.full);
    expect(full.getPage(0).getWidth()).toBe(842); expect(full.getPage(0).getHeight()).toBe(631); expect(full.getPage(0).getRotation().angle).toBe(0);
  });
  it("rejects a non-PDF before storage", async () => await expect(stampSheetPdf(new TextEncoder().encode("not a PDF"))).rejects.toThrow("Invalid PDF"));
});