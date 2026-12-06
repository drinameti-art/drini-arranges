import { Footer } from "./Legal";
import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Moon, Sun, UserRound, LogOut, CreditCard } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { openPaddlePortal } from "@/lib/paddle.functions";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuLabel, DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { supabase } from "@/integrations/supabase/client";
import { useAccount } from "./auth";
import { Logo } from "./Logo";
import { useLang } from "@/lib/i18n";
import { useFreeLeft } from "./usage";

const nav = [
  { to: "/studio", label: "nav.studio" },
  { to: "/scores", label: "nav.scores" },
  { to: "/templates", label: "nav.templates" },
  { to: "/pricing", label: "nav.pricing" },
  { to: "/shop", label: "nav.shop" },
] as const;

/** Light / dark switch; the choice is remembered in this browser. */
function ThemeToggle() {
  const { t } = useLang();
  const [dark, setDark] = useState(false);
  useEffect(() => { setDark(document.documentElement.classList.contains("dark")); }, []);
  const flip = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    try { localStorage.setItem("drini.theme", next ? "dark" : "light"); } catch { /* private mode */ }
  };
  return (
    <button type="button" onClick={flip} aria-label={dark ? t("theme.light") : t("theme.dark")} title={dark ? t("theme.light") : t("theme.dark")}
      className="flex h-11 w-11 items-center justify-center rounded-full border border-border bg-paper text-graphite transition-colors hover:text-ink">
      {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </button>
  );
}

export function TopBar() {
  const { t, lang, setLang } = useLang();
  const left = useFreeLeft();
  const { user } = useAccount();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);
  const [openingPortal, setOpeningPortal] = useState(false);
  const portal = useServerFn(openPaddlePortal);
  async function manageSubscription() {
    setOpeningPortal(true);
    // Open synchronously on the gesture so browsers don't block the new tab.
    const tab = window.open("about:blank", "_blank");
    if (tab) tab.opener = null;
    try {
      const result = await portal();
      if (!result.ok) throw new Error("Portal unavailable");
      if (tab) tab.location.href = result.url;
      else window.location.assign(result.url);
    } catch { tab?.close(); toast.error(t("pay.portalError")); }
    finally { setOpeningPortal(false); }
  }
  async function signOut() {
    setSigningOut(true);
    try {
      await queryClient.cancelQueries();
      queryClient.clear();
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      await navigate({ to: "/login", replace: true });
    } catch { toast.error(t("auth.signOutError")); }
    finally { setSigningOut(false); }
  }
  return (
    <header className="border-b border-border bg-paper">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2.5 sm:px-4 md:px-6 md:py-3">
        <Logo />
        <nav className="order-3 -mx-1 flex w-[calc(100%+0.5rem)] gap-0.5 overflow-x-auto [scrollbar-width:none] md:order-none md:mx-0 md:ml-6 md:w-auto">
          {nav.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              activeOptions={{ exact: true }}
              className="flex min-h-10 shrink-0 items-center rounded-md px-3 text-sm font-medium text-graphite hover:bg-beige/60 hover:text-ink"
              activeProps={{ className: "bg-beige text-ink" }}
            >
              {t(n.label)}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          {user && left && (
            <span className="hidden text-sm text-graphite lg:inline" title={left.unlimited ? t("usage.unlimited") : t("usage.left", { n: left.left, max: left.limit })}>
              {left.unlimited ? t("usage.unlimited") : t("usage.short", { n: left.left, max: left.limit })}
              {left.plan !== "free" && <> · {t(left.plan === "pro" ? "plan.pro" : "plan.studio")}</>}
            </span>
          )}
          <div className="flex rounded-md border border-border bg-background p-0.5 text-xs font-medium" role="group" aria-label="Language / Gjuha">
            {(["en", "sq"] as const).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => setLang(l)}
                aria-pressed={lang === l}
                className={`meta min-h-8 min-w-9 rounded-[5px] px-2 ${lang === l ? "bg-paper text-ink ring-1 ring-border" : "text-graphite hover:text-ink"}`}
              >
                {l.toUpperCase()}
              </button>
            ))}
          </div>
          <ThemeToggle />
          {!(left && (left.unlimited || left.plan !== "free")) && <Link to="/pricing" className="btn btn-outline hidden sm:inline-flex">{t("upgrade")}</Link>}
          {user ? <DropdownMenu>
            <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="btn btn-ghost h-10 w-10 rounded-md p-0" aria-label={t("auth.account")}><UserRound className="h-4 w-4" /></Button></DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="card-paper max-w-[calc(100vw-2rem)] text-ink">
              <DropdownMenuLabel className="max-w-64 break-all text-sm font-normal">{user.email}</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild><Link to="/scores">{t("nav.scores")}</Link></DropdownMenuItem>
              <DropdownMenuItem asChild><Link to="/purchases">{t("shop.purchases")}</Link></DropdownMenuItem>
              {left && left.plan !== "free" && <DropdownMenuItem disabled={openingPortal} onSelect={() => void manageSubscription()}><CreditCard />{t("pay.manage")}</DropdownMenuItem>}
              <DropdownMenuItem disabled={signingOut} onSelect={() => void signOut()}><LogOut />{t("auth.signOut")}</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu> : <Button asChild variant="ghost" className="btn btn-ghost"><Link to="/login">{t("auth.signIn")}</Link></Button>}
        </div>
      </div>
    </header>
  );
}

export function PageShell({ children, bottomBar = false }: { children: React.ReactNode; bottomBar?: boolean }) {
  return (
    <div className={`flex min-h-screen flex-col ${bottomBar ? "pb-[calc(4.5rem+env(safe-area-inset-bottom))] lg:pb-0" : ""}`}>
      <TopBar />
      <div className="flex-1">{children}</div>
      <Footer />
    </div>
  );
}
