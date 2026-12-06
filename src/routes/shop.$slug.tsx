import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { PageShell } from "@/components/drini/TopBar";
import { SheetPreview, SheetBuyButton, SheetListen, SheetProductCard, relatedProducts, shopQueryOptions, useShopAccount } from "@/components/drini/SheetShop";
import { useAccount } from "@/components/drini/auth";
import { optionLabel, useLang } from "@/lib/i18n";

export const Route = createFileRoute("/shop/$slug")({
  staticData: { sitemap: true },
  loader: async ({ context, params }) => { const products = await context.queryClient.ensureQueryData(shopQueryOptions); return products.find((p) => p.slug === params.slug) ?? null; },
  head: ({ loaderData }) => ({ meta: [
    { title: `${loaderData?.title ?? "Sheet music"} · DriniArranges Shop` }, { name: "description", content: loaderData?.description.slice(0, 160) || "Preview and buy DriniArranges sheet music as a downloadable PDF." },
    { property: "og:title", content: `${loaderData?.title ?? "Sheet music"} · DriniArranges Shop` }, { property: "og:description", content: loaderData?.subtitle || "Sheet music, ready to print and play." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
    ...(!loaderData ? [{ name: "robots", content: "noindex" }] : []),
  ] }), component: SheetDetail,
});
function SheetDetail() {
  const { slug } = Route.useParams();
  const { data: products } = useSuspenseQuery(shopQueryOptions);
  const product = products.find((p) => p.slug === slug);
  const { user } = useAccount();
  const account = useShopAccount();
  const { t, lang } = useLang();
  return <PageShell><main className="mx-auto max-w-6xl px-4 py-10 md:px-6"><Link to="/shop" className="btn btn-ghost mb-8">{t("shop.back")}</Link>
    {!product ? <p className="text-graphite">{t("shop.notFound")}</p> : <div className="grid items-start gap-8 md:grid-cols-2">
      <SheetPreview url={product.previewUrl} title={product.title} pages={2} />
      <div><h1 className="break-words text-4xl text-ink">{product.title}</h1><p className="mt-3 text-lg text-graphite">{product.subtitle}</p><p className="mt-6 whitespace-pre-wrap text-ink">{product.description}</p>
        <dl className="my-8 grid grid-cols-2 gap-4 border-y border-border py-5 text-sm"><div><dt className="label-caps">{t("shop.ensemble")}</dt><dd className="mt-1">{optionLabel(product.ensemble, lang)}</dd></div><div><dt className="label-caps">{t("shop.level")}</dt><dd className="mt-1">{optionLabel(product.level, lang)}</dd></div><div><dt className="label-caps">PDF</dt><dd className="mt-1">{t("shop.pages", { n: product.pages })}</dd></div><div><dt className="label-caps">{t("shop.rights")}</dt><dd className="mt-1">{t(product.rights === "licensed" ? "shop.licensed" : product.rights === "public_domain" ? "shop.public_domain" : "shop.original")}</dd></div></dl>
        {product.licence_note && <p className="mb-6 text-sm text-graphite">{product.licence_note}</p>}
        <SheetListen url={product.listenUrl} />
        <p className="font-display text-3xl text-ink">{new Intl.NumberFormat(lang === "sq" ? "sq-AL" : "en-IE", { style: "currency", currency: product.currency }).format(product.price_cents / 100)}</p><p className="mt-2 mb-5 text-sm text-graphite">{t("shop.oneTime")}</p>
        <SheetBuyButton productId={product.id} owned={Boolean(user && (account.data?.admin || account.data?.purchasedIds.includes(product.id)))} />
        <p className="mt-5 text-xs text-graphite">{t("shop.digitalNote")}</p>
      </div>
    </div>}
    {product && relatedProducts(products, product).length > 0 && <section className="mt-16">
      <h2 className="text-2xl text-ink">{t("shop.related")}</h2>
      <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{relatedProducts(products, product).map((p) => <SheetProductCard key={p.id} product={p} owned={Boolean(user && account.data?.purchasedIds.includes(p.id))} />)}</div>
    </section>}
  </main></PageShell>;
}