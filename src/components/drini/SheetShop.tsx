import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, ShoppingBag } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useLang, optionLabel, tr } from "@/lib/i18n";
import { listShopProducts, getShopAccount, getSheetDownload, createSheetCheckout } from "@/lib/shop.functions";
import { useAccount } from "./auth";
import { checkoutPaddle, checkoutListeners } from "./PaddleCheckout";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

export const shopQueryOptions = queryOptions({ queryKey: ["shop", "products"], queryFn: () => listShopProducts(), staleTime: 60000 });
export type ShopProduct = Awaited<ReturnType<typeof listShopProducts>>[number];
export function useShopAccount() {
  const { user } = useAccount();
  const read = useServerFn(getShopAccount);
  return useQuery({ queryKey: ["shop", "account", user?.id], queryFn: () => read(), enabled: Boolean(user), staleTime: 30000 });
}
export function SheetPreview({ url, title }: { url: string; title: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { t } = useLang();
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  useEffect(() => {
    let alive = true;
    let cleanup: (() => void) | undefined;
    setState("loading");
    async function render() {
      if (!url) { setState("error"); return; }
      const pdf = await import("pdfjs-dist");
      pdf.GlobalWorkerOptions.workerSrc = workerUrl;
      if (!alive) return;
      const task = pdf.getDocument({ url });
      cleanup = () => { void task.destroy(); };
      const document = await task.promise;
      const page = await document.getPage(1);
      const view = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: Math.min(2, 1000 / view.width) });
      const el = canvas.current;
      if (!alive || !el) return;
      const context = el.getContext("2d");
      if (!context) throw new Error("Preview unavailable");
      el.width = viewport.width; el.height = viewport.height;
      await page.render({ canvas: el, canvasContext: context, viewport }).promise;
      if (alive) setState("ready");
    }
    void render().catch(() => { if (alive) setState("error"); });
    return () => { alive = false; cleanup?.(); };
  }, [url]);
  return <div className="relative flex aspect-[3/4] items-center justify-center overflow-hidden rounded-xl border border-border bg-paper p-2">
    <canvas ref={canvas} role="img" aria-label={t("shop.preview", { title })} className={`max-h-full max-w-full object-contain ${state === "ready" ? "" : "invisible"}`} />
    {state !== "ready" && <p className="absolute text-sm text-graphite">{t(state === "error" ? "shop.previewError" : "shop.loading")}</p>}
  </div>;
}
export function SheetDownloadButton({ productId }: { productId: string }) {
  const download = useServerFn(getSheetDownload);
  const [busy, setBusy] = useState(false);
  const { t } = useLang();
  async function open() {
    setBusy(true);
    try { const result = await download({ data: { product_id: productId } }); window.location.assign(result.url); }
    catch { toast.error(t("shop.error")); }
    finally { setBusy(false); }
  }
  return <Button variant="ghost" className="btn btn-primary" disabled={busy} onClick={() => void open()}><Download className="h-4 w-4" />{t(busy ? "shop.loading" : "shop.download")}</Button>;
}
export function SheetBuyButton({ productId, owned = false }: { productId: string; owned?: boolean }) {
  const { user, ready } = useAccount();
  const { t } = useLang();
  const navigate = useNavigate();
  const begin = useServerFn(createSheetCheckout);
  const read = useServerFn(getShopAccount);
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [paid, setPaid] = useState(false);
  const transaction = useRef<string | null>(null);
  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let polling = false;
    const listener: Parameters<typeof checkoutListeners.add>[0] = (event) => {
      if (event.data?.transaction_id !== transaction.current) return;
      if (event.name === "checkout.closed") { setBusy(false); return; }
      if (event.name === "checkout.error" || event.name === "checkout.payment.failed") { setBusy(false); toast.error(tr("pay.error")); return; }
      if (event.name !== "checkout.completed" || polling) return;
      polling = true; setBusy(false); setConfirming(true);
      let attempts = 0;
      const poll = async () => {
        if (!alive) return;
        try {
          const account = await read();
          if (!alive) return;
          if (account.purchasedIds.includes(productId)) {
            setPaid(true); setConfirming(false); toast.success(tr("shop.paid"));
            void queryClient.invalidateQueries({ queryKey: ["shop"] }); return;
          }
        } catch { /* Payment is not an entitlement until the signed webhook records it. */ }
        if (++attempts < 30) timer = setTimeout(() => void poll(), 2000);
        else { setConfirming(false); toast.info(tr("shop.pending")); }
      };
      void poll();
    };
    checkoutListeners.add(listener);
    return () => { alive = false; clearTimeout(timer); checkoutListeners.delete(listener); };
  }, [productId, read, queryClient, user?.id]);
  useEffect(() => { setPaid(false); transaction.current = null; }, [user?.id]);
  async function open() {
    if (!user) {
      sessionStorage.setItem("drini:after-login", "/shop");
      await navigate({ to: "/login", search: { redirect: "/shop" } }); return;
    }
    setBusy(true);
    try {
      const result = await begin({ data: { product_id: productId } });
      if (!result.ok) {
        if (result.reason === "owned") { void queryClient.invalidateQueries({ queryKey: ["shop"] }); setPaid(true); }
        else toast.error(t(result.reason === "unconfigured" ? "pay.unconfigured" : "pay.error"));
        setBusy(false); return;
      }
      const paddle = await checkoutPaddle(result.clientToken, result.environment);
      if (!paddle) throw new Error("Checkout unavailable");
      transaction.current = result.transactionId;
      paddle.Checkout.open({ transactionId: result.transactionId, customer: { email: result.email }, settings: { displayMode: "overlay", allowLogout: false } });
    } catch { setBusy(false); toast.error(t("pay.error")); }
  }
  if (user && (owned || paid)) return <SheetDownloadButton productId={productId} />;
  return <Button variant="ghost" className="btn btn-primary" disabled={!ready || busy || confirming} onClick={() => void open()}><ShoppingBag className="h-4 w-4" />{t(confirming ? "shop.confirming" : busy ? "pay.opening" : user ? "shop.buy" : "shop.signIn")}</Button>;
}
export function SheetProductCard({ product, owned }: { product: ShopProduct; owned: boolean }) {
  const { t, lang } = useLang();
  return <article className="card-paper min-w-0 p-5">
    <Link to="/shop/$slug" params={{ slug: product.slug }}><SheetPreview url={product.previewUrl} title={product.title} />
      <h2 className="mt-4 break-words text-xl text-ink">{product.title}</h2>
      {product.subtitle && <p className="mt-1 text-sm text-graphite">{product.subtitle}</p>}
    </Link>
    <p className="mt-3 text-sm text-graphite">{optionLabel(product.ensemble, lang)}</p>
    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-graphite"><span className="rounded-full bg-beige px-3 py-1 text-ink">{optionLabel(product.level, lang)}</span><span>{t("shop.pages", { n: product.pages })}</span></div>
    <div className="mt-5 flex flex-wrap items-center justify-between gap-3"><span className="font-display text-xl text-ink">{new Intl.NumberFormat(lang === "sq" ? "sq-AL" : "en-IE", { style: "currency", currency: product.currency }).format(product.price_cents / 100)}</span><SheetBuyButton productId={product.id} owned={owned} /></div>
  </article>;
}