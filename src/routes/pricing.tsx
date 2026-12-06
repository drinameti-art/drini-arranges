import { useAccount } from "@/components/drini/auth";
import { useFreeLeft } from "@/components/drini/usage";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Check } from "lucide-react";
import { PageShell } from "@/components/drini/TopBar";
import { useLang } from "@/lib/i18n";
import { PaddleCheckoutButton } from "@/components/drini/PaddleCheckout";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/pricing")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: "Pricing · DriniArranges" },
      { name: "description", content: "Free, Pro and Studio plans for students, teachers and working musicians." },
      { property: "og:title", content: "Pricing · DriniArranges" },
      { property: "og:description", content: "Free, Pro and Studio plans for students, teachers and working musicians." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Pricing,
});

const tiers = [
  { name: "pr.free", blurb: "pr.freeBlurb", price: "€0", period: "pr.month", features: ["pr.f.free1", "pr.f.free2", "pr.f.free3", "pr.f.free4"], cta: "pr.current", featured: false },
  { name: "pr.pro", blurb: "pr.proBlurb", price: "€29.99", period: "pr.week", features: ["pr.f.pro1", "pr.f.pro2", "pr.f.pro3", "pr.f.pro4"], cta: "pr.soon", featured: true },
  { name: "pr.studio", blurb: "pr.studioBlurb", price: "€59.99", period: "pr.month", features: ["pr.f.st1", "pr.f.st2", "pr.f.st3", "pr.f.st4"], cta: "pr.soon", featured: false },
] as const;

function Pricing() {
  const { t } = useLang();
  const { user } = useAccount();
  const left = useFreeLeft();
  // which card is the user's own plan (none for unlimited accounts or when signed out)
  const current = user && left && !left.unlimited ? left.plan : null;
  return (
    <PageShell>
      <main className="mx-auto max-w-5xl px-4 py-12 md:px-6">
        <div className="text-center">
          <h1 className="text-4xl text-ink md:text-5xl">{t("pr.title")}</h1>
          <p className="mt-3 text-graphite">{t("pr.sub")}</p>
        </div>
        {left?.unlimited && <p className="mx-auto mt-6 w-fit rounded-md border border-brass/50 bg-brass-soft px-4 py-2 text-sm text-ink">{t("pr.unlimited")}</p>}
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {tiers.map((tier) => (
            <div key={tier.name} className={`relative flex flex-col rounded-[var(--radius-card)] border bg-paper p-7 text-ink ${tier.featured ? "border-brass ring-1 ring-brass" : "border-border"}`}>
              {tier.featured && <span className="pill absolute -top-3 left-6 bg-brass text-on-brass">{t("pr.popular")}</span>}
              <h2 className="label-caps text-ink">{t(tier.name)}</h2>
              <p className="mt-2 text-sm text-graphite">{t(tier.blurb)}</p>
              <p className="tabular mt-6 font-display text-5xl leading-none font-medium">{tier.price}<span className="font-sans text-sm font-normal text-graphite"> {t(tier.period)}</span></p>
              <ul className="mt-6 flex-1 space-y-3 border-t border-border pt-6 text-sm">
                {tier.features.map((f) => <li key={f} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-brass-ink" />{t(f)}</li>)}
              </ul>
              {(tier.name === "pr.free" ? current === "free" : tier.name === "pr.pro" ? current === "pro" : current === "studio")
                ? <Button variant="ghost" disabled className="btn btn-outline mt-8 disabled:cursor-default disabled:opacity-80">{t("pr.current")}</Button>
                : tier.name === "pr.free"
                  ? <Link to="/studio" className="btn btn-outline mt-8">{t(left?.unlimited || current ? "pr.openStudio" : "pr.startFree")}</Link>
                  : left?.unlimited ? null : <PaddleCheckoutButton plan={tier.name === "pr.pro" ? "pro" : "studio"} className={`btn mt-8 ${tier.featured ? "btn-accent" : "btn-outline"}`} />}
            </div>
          ))}
        </div>
        <p className="mt-8 text-center text-sm text-graphite">{t("pr.note")}</p>
      </main>
    </PageShell>
  );
}
