import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState, useRef, type FormEvent } from "react";
import { base64ToFile, takeShopDraft } from "@/lib/shop-draft";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Upload, Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import { PageShell } from "@/components/drini/TopBar";
import { useShopAccount, SheetDownloadButton, SheetPreview } from "@/components/drini/SheetShop";
import { useAccount } from "@/components/drini/auth";
import { Button } from "@/components/ui/button";
import { listAdminSheets, uploadSheetProduct, updateSheetProduct } from "@/lib/shop.functions";
import { sheetMetadata, type SheetMetadata } from "@/lib/shop-rules";
import { optionLabel, useLang } from "@/lib/i18n";

export const Route = createFileRoute("/shop/admin")({ staticData: { sitemap: false }, head: () => ({ meta: [
  { title: "Manage Sheet Music Shop · DriniArranges" }, { name: "description", content: "Manage DriniArranges sheet music products." }, { property: "og:title", content: "Manage Sheet Music Shop · DriniArranges" }, { property: "og:description", content: "Sheet music administration." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" },
] }), component: ShopAdmin });
const empty: SheetMetadata = { title: "", subtitle: "", description: "", ensemble: "Solo piano", level: "Easy", price_cents: 999, rights: "original", licence_note: "", published: false };
function ShopAdmin() {
  const { user, ready } = useAccount();
  const account = useShopAccount();
  const { t, lang } = useLang();
  const list = useServerFn(listAdminSheets);
  const upload = useServerFn(uploadSheetProduct);
  const update = useServerFn(updateSheetProduct);
  const client = useQueryClient();
  const products = useQuery({ queryKey: ["shop", "admin", user?.id], queryFn: () => list(), enabled: Boolean(user && account.data?.admin) });
  const [metadata, setMetadata] = useState<SheetMetadata>(empty);
  const [price, setPrice] = useState("9.99");
  const [editing, setEditing] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  // a score sent from the Studio with "Sell in shop": its PDF and ABC are attached, details filled in
  const [draft, setDraft] = useState<{ pdf: File; abc: string } | null>(null);
  useEffect(() => {
    const d = takeShopDraft();
    if (!d) return;
    setDraft({ pdf: base64ToFile(d.pdf, `${d.title || "score"}.pdf`), abc: d.abc });
    setMetadata((m) => ({ ...m, title: d.title.slice(0, 160), subtitle: t("shop.byDrini"), ensemble: d.ensemble || m.ensemble, level: (["Easy", "Intermediate", "Advanced"].includes(d.level) ? d.level : "Intermediate") as SheetMetadata["level"], description: d.description }));
  }, [t]);
  function reset() { setMetadata(empty); setPrice("9.99"); setEditing(null); setDraft(null); if (file.current) file.current.value = ""; }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const parsed = sheetMetadata.safeParse({ ...metadata, price_cents: Math.round(Number(price) * 100) });
    if (!parsed.success) { toast.error(t(metadata.rights === "licensed" && metadata.published && !metadata.licence_note.trim() ? "shop.licenceRequired" : "shop.error")); return; }
    setBusy(true);
    try {
      if (editing) await update({ data: { product_id: editing, metadata: parsed.data } });
      else {
        const pdf = file.current?.files?.[0] ?? draft?.pdf;
        if (!pdf) throw new Error("PDF required");
        const form = new FormData(); form.set("metadata", JSON.stringify(parsed.data)); form.set("pdf", pdf);
        if (draft && !file.current?.files?.[0]) form.set("abc", draft.abc);
        await upload({ data: form });
      }
      reset(); toast.success(t("shop.saved")); await client.invalidateQueries({ queryKey: ["shop"] });
    } catch { toast.error(t("shop.error")); }
    finally { setBusy(false); }
  }
  async function toggle(product: NonNullable<typeof products.data>[number]) {
    if (product.rights === "licensed" && !product.licence_note.trim() && !product.published) { toast.error(t("shop.licenceRequired")); return; }
    setBusy(true);
    try { await update({ data: { product_id: product.id, metadata: sheetMetadata.parse({ ...product, published: !product.published }) } }); await client.invalidateQueries({ queryKey: ["shop"] }); }
    catch { toast.error(t("shop.error")); }
    finally { setBusy(false); }
  }
  return <PageShell><main className="mx-auto max-w-5xl px-4 py-10 md:px-6"><h1 className="text-4xl text-ink">{t("shop.admin")}</h1>
    {!ready ? <p className="mt-8">{t("shop.loading")}</p> : !user ? <Link to="/login" search={{ redirect: "/shop/admin" }} className="btn btn-primary mt-8">{t("auth.signIn")}</Link> : account.isPending ? <p className="mt-8">{t("shop.loading")}</p> : !account.data?.admin ? <p className="mt-8 text-graphite">{t("shop.denied")}</p> : <>
      <h2 className="mt-8 text-2xl text-ink">{t(editing ? "shop.edit" : "shop.upload")}</h2>
      <form onSubmit={(e) => void submit(e)} className="mt-5 grid gap-4 sm:grid-cols-2">
        {!editing && <label className="min-w-0 sm:col-span-2"><span className="label-caps">{t("shop.pdf")}</span>{draft && <p className="mt-2 rounded-lg bg-beige px-3 py-2 text-sm text-ink">{t("shop.fromStudio", { name: draft.pdf.name })}</p>}<input ref={file} type="file" accept="application/pdf,.pdf" required={!draft} className="field mt-2 w-full min-w-0" /></label>}
        <label className="min-w-0"><span className="label-caps">{t("shop.titleLabel")}</span><input className="field mt-2 w-full" required maxLength={160} value={metadata.title} onChange={(e) => setMetadata({ ...metadata, title: e.target.value })} /></label>
        <label className="min-w-0"><span className="label-caps">{t("shop.subtitle")}</span><input className="field mt-2 w-full" maxLength={240} value={metadata.subtitle} onChange={(e) => setMetadata({ ...metadata, subtitle: e.target.value })} /></label>
        <label className="sm:col-span-2"><span className="label-caps">{t("shop.description")}</span><textarea rows={4} className="field mt-2 w-full" maxLength={10000} value={metadata.description} onChange={(e) => setMetadata({ ...metadata, description: e.target.value })} /></label>
        <label className="min-w-0"><span className="label-caps">{t("shop.ensemble")}</span><input className="field mt-2 w-full" required maxLength={160} value={metadata.ensemble} onChange={(e) => setMetadata({ ...metadata, ensemble: e.target.value })} /></label>
        <label className="min-w-0"><span className="label-caps">{t("shop.level")}</span><select className="field mt-2 w-full" value={metadata.level} onChange={(e) => setMetadata({ ...metadata, level: e.target.value === "Advanced" ? "Advanced" : e.target.value === "Intermediate" ? "Intermediate" : "Easy" })}>{["Easy", "Intermediate", "Advanced"].map((l) => <option key={l} value={l}>{optionLabel(l, lang)}</option>)}</select></label>
        <label className="min-w-0"><span className="label-caps">{t("shop.price")}</span><input type="number" min="0.01" max="10000" step="0.01" required className="field mt-2 w-full" value={price} onChange={(e) => setPrice(e.target.value)} /></label>
        <label className="min-w-0"><span className="label-caps">{t("shop.rights")}</span><select className="field mt-2 w-full" value={metadata.rights} onChange={(e) => setMetadata({ ...metadata, rights: e.target.value === "licensed" ? "licensed" : e.target.value === "public_domain" ? "public_domain" : "original" })}>{(["original", "public_domain", "licensed"] as const).map((r) => <option key={r} value={r}>{t(r === "original" ? "shop.original" : r === "licensed" ? "shop.licensed" : "shop.public_domain")}</option>)}</select></label>
        {metadata.rights === "licensed" && <label className="sm:col-span-2"><span className="label-caps">{t("shop.licence")}</span><textarea className="field mt-2 w-full" required={metadata.published} rows={2} maxLength={4000} value={metadata.licence_note} onChange={(e) => setMetadata({ ...metadata, licence_note: e.target.value })} /></label>}
        <label className="flex min-h-11 items-center gap-3 text-sm text-ink"><input type="checkbox" checked={metadata.published} onChange={(e) => setMetadata({ ...metadata, published: e.target.checked })} />{t("shop.published")}</label>
        <div className="flex flex-wrap justify-end gap-2"><Button type="submit" variant="ghost" className="btn btn-primary" disabled={busy}><Upload className="h-4 w-4" />{t(busy ? "shop.loading" : "shop.save")}</Button>{editing && <Button variant="ghost" className="btn btn-ghost" onClick={reset}>{t("shop.cancel")}</Button>}</div>
      </form>
      <h2 className="mt-12 text-2xl text-ink">{t("shop.products")}</h2>
      {products.isPending ? <p className="mt-5">{t("shop.loading")}</p> : products.isError ? <p role="alert" className="mt-5">{t("shop.error")}</p> : !products.data.length ? <p className="mt-5 text-graphite">{t("shop.noProducts")}</p> : <div className="mt-4 divide-y divide-border">{products.data.map((p) => <article key={p.id} className="flex flex-wrap items-center justify-between gap-4 py-5"><div className="w-28 shrink-0"><SheetPreview url={p.previewUrl} title={p.title} /></div><div className="min-w-0 flex-1"><h3 className="break-words text-xl text-ink">{p.title}</h3><p className="mt-1 text-sm text-graphite">{t(p.published ? "shop.published" : "shop.draft")} · {t("shop.pages", { n: p.pages })} · €{(p.price_cents / 100).toFixed(2)}</p></div><div className="flex flex-wrap gap-2">
        <Button variant="ghost" className="btn btn-ghost" disabled={busy} onClick={() => { setEditing(p.id); setMetadata(sheetMetadata.parse(p)); setPrice((p.price_cents / 100).toFixed(2)); window.scrollTo({ top: 0, behavior: "smooth" }); }}><Pencil className="h-4 w-4" />{t("shop.edit")}</Button>
        <Button variant="ghost" className="btn btn-outline" disabled={busy} onClick={() => void toggle(p)}>{p.published ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}{t(p.published ? "shop.unpublish" : "shop.publish")}</Button><SheetDownloadButton productId={p.id} />
      </div></article>)}</div>}
    </>}
  </main></PageShell>;
}