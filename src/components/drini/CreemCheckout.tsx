import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { beginCreemCheckout } from "@/lib/creem.functions";
import { getUsage } from "@/lib/drini.functions";
import type { CreemPlan } from "@/lib/creem-rules";
import { useLang, tr } from "@/lib/i18n";
import { useAccount } from "./auth";
import { refreshUsage, useFreeLeft } from "./usage";

/** Subscribe sends the visitor to Creem's hosted checkout; access changes only when the signed webhook arrives. */
export function CreemCheckoutButton({ plan, className }: { plan: CreemPlan; className?: string }) {
  const { t } = useLang();
  const { user, ready } = useAccount();
  const usage = useFreeLeft();
  const navigate = useNavigate();
  const begin = useServerFn(beginCreemCheckout);
  const readUsage = useServerFn(getUsage);
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);

  // Back from Creem (?checkout=done&plan=…): wait until the webhook has switched the plan on.
  useEffect(() => {
    if (!user) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("checkout") !== "done" || params.get("plan") !== plan) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let attempts = 0;
    setConfirming(true);
    toast.success(tr("pay.success"));
    const clear = () => { params.delete("checkout"); params.delete("plan"); const q = params.toString(); window.history.replaceState(null, "", window.location.pathname + (q ? `?${q}` : "")); };
    const sync = async () => {
      if (!alive) return;
      try {
        const current = await readUsage();
        refreshUsage();
        if (current.plan === plan) { setConfirming(false); clear(); toast.success(tr("pay.active")); void queryClient.invalidateQueries(); return; }
      } catch { /* the webhook may still be arriving */ }
      if (++attempts < 20) timer = setTimeout(() => void sync(), 2000);
      else if (alive) { setConfirming(false); clear(); toast.info(tr("pay.pending")); }
    };
    void sync();
    return () => { alive = false; clearTimeout(timer); };
  }, [plan, user?.id, readUsage, queryClient]);

  const paid = usage?.plan === "pro" || usage?.plan === "studio";
  async function open() {
    if (!user) {
      try { sessionStorage.setItem("drini:after-login", "/pricing"); } catch { /* use query parameter */ }
      await navigate({ to: "/login", search: { redirect: "/pricing" } });
      return;
    }
    if (busy || confirming) return;
    setBusy(true);
    try {
      const result = await begin({ data: { plan, origin: window.location.origin } });
      if (!result.ok) { toast.error(t(result.reason === "unconfigured" ? "pay.unconfigured" : "pay.error")); setBusy(false); return; }
      window.location.assign(result.url);
    } catch { toast.error(t("pay.error")); setBusy(false); }
  }
  return <Button variant="ghost" className={className ?? "btn btn-primary mt-6 w-full"} disabled={!ready || busy || confirming || paid} onClick={() => void open()}>
    {t(busy ? "pay.opening" : confirming ? "pay.confirming" : usage?.plan === plan ? "pr.current" : paid ? "pay.usePortal" : "pay.subscribe", { plan: t(plan === "pro" ? "plan.pro" : "plan.studio") })}
  </Button>;
}
