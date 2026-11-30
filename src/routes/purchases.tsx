import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { PageShell } from "@/components/drini/TopBar";
import { SheetDownloadButton } from "@/components/drini/SheetShop";
import { useAccount } from "@/components/drini/auth";
import { listSheetPurchases } from "@/lib/shop.functions";
import { optionLabel, useLang } from "@/lib/i18n";

export const Route = createFileRoute("/purchases")({ staticData: { sitemap: false }, head: () => ({ meta: [
  { title: "My sheet music · DriniArranges" }, { name: "description", content: "Download sheet music purchased from the DriniArranges Shop." }, { property: "og:title", content: "My sheet music · DriniArranges" }, { property: "og:description", content: "Your purchased sheet music PDFs." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" },
] }), component: Purchases });
function Purchases() {
  const { user, ready } = useAccount();
  const { t, lang } = useLang();
  const read = useServerFn(listSheetPurchases);
  const query = useQuery({ queryKey: ["shop", "purchases", user?.id], queryFn: () => read(), enabled: Boolean(user) });
  return <PageShell><main className="mx-auto max-w-5xl px-4 py-10 md:px-6"><h1 className="text-4xl text-ink">{t("shop.purchases")}</h1>
    {!ready ? <p className="mt-8">{t("shop.loading")}</p> : !user ? <Link to="/login" search={{ redirect: "/purchases" }} className="btn btn-primary mt-8">{t("auth.signIn")}</Link> : query.isPending ? <p className="mt-8">{t("shop.loading")}</p> : query.isError ? <p role="alert" className="mt-8">{t("shop.error")}</p> : !query.data.length ? <div className="mt-8"><p className="text-graphite">{t("shop.noPurchases")}</p><Link to="/shop" className="btn btn-outline mt-5">{t("nav.shop")}</Link></div> : <div className="mt-8 divide-y divide-border">{query.data.map((p) => <article key={p.id} className="flex flex-wrap items-center justify-between gap-4 py-6"><div><h2 className="text-2xl text-ink">{p.product?.title}</h2><p className="mt-2 text-sm text-graphite">{optionLabel(p.product?.ensemble ?? "", lang)} · {new Date(p.created_at).toLocaleDateString(lang === "sq" ? "sq-AL" : "en-GB")}</p></div><SheetDownloadButton productId={p.product_id} /></article>)}</div>}
  </main></PageShell>;
}