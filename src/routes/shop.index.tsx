import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { PageShell } from "@/components/drini/TopBar";
import { SheetProductCard, shopQueryOptions, useShopAccount } from "@/components/drini/SheetShop";
import { useAccount } from "@/components/drini/auth";
import { useLang, optionLabel } from "@/lib/i18n";

export const Route = createFileRoute("/shop/")({
  staticData: { sitemap: true },
  loader: ({ context }) => context.queryClient.ensureQueryData(shopQueryOptions),
  head: () => ({ meta: [
    { title: "Sheet Music Shop · DriniArranges" }, { name: "description", content: "Buy DriniArranges sheet music PDFs for piano, choir and ensembles. Preview your score and download after a secure one-time payment." },
    { property: "og:title", content: "Sheet Music Shop · DriniArranges" }, { property: "og:description", content: "Sheet music by DriniArranges, ready to print and play." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }), component: Shop,
});
function Shop() {
  const { data: products } = useSuspenseQuery(shopQueryOptions);
  const account = useShopAccount();
  const { user } = useAccount();
  const { t, lang } = useLang();
  const [ensemble, setEnsemble] = useState("");
  const [level, setLevel] = useState("");
  const filtered = products.filter((p) => (!ensemble || p.ensemble === ensemble) && (!level || p.level === level));
  return <PageShell><main className="mx-auto max-w-6xl px-4 py-10 md:px-6">
    <div className="flex flex-wrap items-start justify-between gap-4"><div><h1 className="text-4xl text-ink">{t("shop.title")}</h1><p className="mt-3 text-graphite">{t("shop.sub")}</p></div>
      <div className="flex flex-wrap gap-2">{user && <Link to="/purchases" className="btn btn-ghost">{t("shop.purchases")}</Link>}{account.data?.admin && <Link to="/shop/admin" className="btn btn-outline">{t("shop.admin")}</Link>}</div>
    </div>
    <div className="mt-8 grid max-w-xl grid-cols-2 gap-3"><label className="min-w-0"><span className="label-caps">{t("shop.ensemble")}</span><select className="field mt-2 w-full" value={ensemble} onChange={(e) => setEnsemble(e.target.value)}><option value="">{t("shop.allEnsembles")}</option>{Array.from(new Set(products.map((p) => p.ensemble))).sort().map((e) => <option key={e} value={e}>{optionLabel(e, lang)}</option>)}</select></label>
      <label className="min-w-0"><span className="label-caps">{t("shop.level")}</span><select className="field mt-2 w-full" value={level} onChange={(e) => setLevel(e.target.value)}><option value="">{t("shop.allLevels")}</option>{["Easy", "Intermediate", "Advanced"].map((l) => <option key={l} value={l}>{optionLabel(l, lang)}</option>)}</select></label>
    </div>
    {filtered.length ? <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{filtered.map((p) => <SheetProductCard key={p.id} product={p} owned={Boolean(user && account.data?.purchasedIds.includes(p.id))} />)}</div> : <p className="py-16 text-center text-graphite">{t("shop.empty")}</p>}
  </main></PageShell>;
}