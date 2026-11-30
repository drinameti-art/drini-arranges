import { z } from "zod";

export const DOWNLOAD_SECONDS = 300;
export const MAX_PDF_BYTES = 10 * 1024 * 1024;
export function browserStorageUrl(signedUrl: string, publicBase: string) {
  const url = new URL(signedUrl);
  const start = url.pathname.indexOf("/storage/v1/");
  if (start < 0) throw new Error("Invalid storage URL");
  return `${publicBase.replace(/\/$/, "")}${url.pathname.slice(start)}${url.search}`;
}
export const sheetMetadata = z.object({
  title: z.string().trim().min(1).max(160), subtitle: z.string().trim().max(240),
  description: z.string().trim().max(10000), ensemble: z.string().trim().min(1).max(160),
  level: z.enum(["Easy", "Intermediate", "Advanced"]), price_cents: z.number().int().min(1).max(1000000),
  rights: z.enum(["original", "public_domain", "licensed"]), licence_note: z.string().trim().max(4000), published: z.boolean(),
}).refine((p) => !p.published || p.rights !== "licensed" || p.licence_note.length > 0, { message: "A licence note is required before publishing licensed music", path: ["licence_note"] });
export type SheetMetadata = z.infer<typeof sheetMetadata>;
export const sheetEventSchema = z.object({
  event_type: z.literal("transaction.completed"),
  data: z.object({
    id: z.string().regex(/^txn_[a-z0-9]{26}$/), status: z.literal("completed"), customer_id: z.string(), currency_code: z.literal("EUR"),
    custom_data: z.object({ kind: z.literal("sheet"), product_id: z.string().uuid(), user_id: z.string().uuid() }),
    items: z.array(z.object({ price: z.object({ id: z.string() }), quantity: z.literal(1) })).length(1),
    details: z.object({ totals: z.object({ total: z.string().regex(/^\d+$/) }) }),
  }),
});
export type SheetEvent = z.infer<typeof sheetEventSchema>;
export function matchesSheetCheckout(event: SheetEvent, checkout: { transaction_id: string; user_id: string; product_id: string; customer_id: string; price_id: string; currency: string; environment: string }, environment: string) {
  const d = event.data;
  return checkout.transaction_id === d.id && checkout.environment === environment && checkout.user_id === d.custom_data.user_id && checkout.product_id === d.custom_data.product_id && checkout.customer_id === d.customer_id && checkout.currency === d.currency_code && checkout.price_id === d.items[0]?.price.id;
}