import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ShopStrip } from "@/components/drini/SheetShop";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { PageShell } from "@/components/drini/TopBar";
import { RecentList } from "@/components/drini/RecentList";
import { ArrangeForm, StepHead } from "@/components/drini/ArrangeForm";
import { ScoreCard } from "@/components/drini/ScoreCard";
import { DriniChat } from "@/components/drini/DriniChat";
import { useDrini } from "@/components/drini/useDrini";
import { findScore, useLibrary } from "@/components/drini/library";
import { findTemplate, templateText } from "@/components/drini/templates";
import { optionLabel, useLang } from "@/lib/i18n";
import { DriniProgress } from "@/components/drini/DriniProgress";
import { scoreParts } from "@/lib/abc-tools";

export const Route = createFileRoute("/studio")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: "Studio · DriniArranges" },
      { name: "description", content: "Describe a piece or hum a melody and Drini arranges a playable, downloadable score." },
      { property: "og:title", content: "Studio · DriniArranges" },
      { property: "og:description", content: "Describe a piece or hum a melody and Drini arranges a playable, downloadable score." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  validateSearch: (s: Record<string, unknown>): StudioSearch => ({
    ...(s["tab"] === "audio" ? { tab: "audio" as const } : {}),
    ...(s["arrange"] === true || s["arrange"] === "true" ? { arrange: true } : {}),
    ...(typeof s["open"] === "string" ? { open: s["open"] } : {}),
    ...(typeof s["template"] === "string" ? { template: s["template"] } : {}),
    ...(typeof s["ensemble"] === "string" ? { ensemble: s["ensemble"].slice(0, 80) } : {}),
  }),
  component: Studio,
});

type StudioSearch = { tab?: "audio"; arrange?: boolean; open?: string; template?: string; ensemble?: string };

function Studio() {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/studio" });
  const drini = useDrini();

  // Ctrl/Cmd+Z undoes the last change to the score, Ctrl/Cmd+Shift+Z or Ctrl+Y redoes it (not while typing)
  const keys = useRef({ undo: drini.undo, redo: drini.redo, canUndo: drini.canUndo, canRedo: drini.canRedo });
  keys.current = { undo: drini.undo, redo: drini.redo, canUndo: drini.canUndo, canRedo: drini.canRedo };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
      const k = e.key.toLowerCase();
      const redo = (k === "z" && e.shiftKey) || (k === "y" && !e.shiftKey);
      const undo = k === "z" && !e.shiftKey;
      if (undo && keys.current.canUndo) { e.preventDefault(); keys.current.undo(); }
      else if (redo && keys.current.canRedo) { e.preventDefault(); keys.current.redo(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const library = useLibrary();
  const template = search.template ? findTemplate(search.template) : null;
  const { t, lang } = useLang();
  const preset = template ? { id: template.id, title: templateText(template, lang).title, request: template.request }
    : search.ensemble ? { id: `ensemble:${search.ensemble}`, title: optionLabel(search.ensemble, lang), request: { ensemble: search.ensemble } } : null;
  const arrange = drini.arrange;
  const [panels, togglePanel] = usePanels();
  // phones: Drini's chat opens as a sheet from the bottom bar
  const [chatOpen, setChatOpen] = useState(false);
  const isPhone = useIsBelowLg();

  // Suggestions that fit the score on screen (its parts, a piano left hand…).
  const chips = useMemo(() => {
    const parts = scoreParts(drini.score.abc);
    const out: string[] = [];
    if (parts.length > 1) out.push(t("chat.qMelodyTo", { part: parts[1]!.label }));
    if (parts.some((p) => /piano|pno|player|primo|secondo/i.test(p.name))) out.push(t("chat.qLH"));
    out.push(t("chat.qDynamics"), t("chat.qHarmony"), t("chat.qEnding"), t("chat.q1"));
    return out.slice(0, 4);
  }, [drini.score.abc, t]);

  const handedOff = useRef(false);
  useEffect(() => {
    if (handedOff.current) return;
    if (search.open) {
      const saved = findScore(search.open);
      if (!saved) return; // Account cache may still be loading from Cloud.
      handedOff.current = true;
      void drini.open(saved);
      void navigate({ search: {}, replace: true });
      return;
    }
    if (!search.arrange) return;
    handedOff.current = true;
    void arrange();
    void navigate({ search: { tab: "audio" }, replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [library, search.open]);

  return (
    <PageShell bottomBar>
      <main
        className="mx-auto grid max-w-[1440px] gap-5 px-3 py-4 transition sm:px-4 md:gap-6 md:px-6 md:py-6-[grid-template-columns] duration-200 ease-out md:px-6 lg:grid-cols-[var(--col-l)_minmax(0,1fr)_var(--col-r)]"
        style={{ "--col-l": panels.recent ? "40px" : "228px", "--col-r": panels.chat ? "40px" : "360px" } as CSSProperties}
      >
        <div className="order-last min-w-0 lg:order-none"><RecentList
          onExample={(abc) => void drini.preview(abc)}
          selectedId={drini.currentId}
          onOpen={(s) => void drini.open(s)}
          collapsed={panels.recent}
          onToggle={() => togglePanel("recent")}
          onNew={() => {
            const el = document.getElementById("drini-prompt");
            el?.scrollIntoView({ behavior: "smooth", block: "center" });
            el?.focus();
          }}
        /></div>
        <div className="mx-auto w-full min-w-0 max-w-[920px] space-y-5 md:space-y-6">
          <ArrangeForm loading={drini.arranging} onArrange={(r) => void arrange(r)} initialMode={search.tab === "audio" || template?.request.mode === "audio" ? "audio" : "text"} preset={preset} />
          <div className="space-y-2.5">
            <StepHead n={3} label={t("form.step3")} className="px-1" />
            {drini.arranging ? <DriniProgress /> : <ScoreCard score={drini.score} meta={drini.meta} checks={drini.checks} draft={drini.draft} refreshing={drini.busy} onTranspose={(n, label) => void drini.transpose(n, label)} onUndo={drini.undo} onRedo={drini.redo} canUndo={drini.canUndo} canRedo={drini.canRedo} versions={drini.drafts.map((d) => ({ n: d.n, label: d.label, at: d.at }))} onJump={drini.restore} onChat={() => setChatOpen(true)} chatBusy={drini.busy} />}
          </div>
          {!drini.arranging && <ShopStrip compact />}
        </div>
        <div className="hidden min-w-0 lg:sticky lg:top-6 lg:block lg:self-start"><DriniChat msgs={drini.msgs} busy={drini.busy} left={drini.left} onSend={(m) => void drini.revise(m)} drafts={drini.drafts} current={drini.draft} onRestore={drini.restore} chips={chips} collapsed={panels.chat} onToggle={() => togglePanel("chat")} /></div>
      </main>
      {drini.arranging && (
        <div className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-border bg-paper/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
          <div className="mx-auto flex max-w-[920px] items-center gap-3 px-3 py-2">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-border"><span className="h-2 w-2 animate-pulse rounded-full bg-brass" /></span>
            <span className="min-w-0 flex-1 truncate text-sm text-graphite">{t("form.arranging")}</span>
            <button type="button" onClick={() => setChatOpen(true)} className="btn btn-ghost min-h-11 px-3.5">{t("nav.mChat")}</button>
          </div>
        </div>
      )}
      <Sheet open={chatOpen && isPhone} onOpenChange={setChatOpen}>
        <SheetContent side="bottom" className="flex h-[88dvh] flex-col rounded-t-xl border-border bg-background p-0 pt-2 [&>button]:right-3 [&>button]:top-5">
          <SheetTitle className="sr-only">Drini</SheetTitle>
          <span className="mx-auto mb-2 h-1 w-10 shrink-0 rounded-full bg-input" aria-hidden />
          <div className="min-h-0 flex-1 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] [&_#chat]:h-full [&_#chat]:min-h-0">
            <DriniChat msgs={drini.msgs} busy={drini.busy} left={drini.left} onSend={(m) => void drini.revise(m)} drafts={drini.drafts} current={drini.draft} onRestore={drini.restore} chips={chips} />
          </div>
        </SheetContent>
      </Sheet>
    </PageShell>
  );
}

type Panels = { recent: boolean; chat: boolean };
const PANELS_KEY = "drini:panels";

/** Which side panels are folded on desktop; remembered in this browser. */
function usePanels(): [Panels, (k: keyof Panels) => void] {
  const [p, setP] = useState<Panels>({ recent: false, chat: false });
  useEffect(() => {
    try {
      const v = JSON.parse(localStorage.getItem(PANELS_KEY) ?? "null") as Partial<Panels> | null;
      if (v) setP({ recent: !!v.recent, chat: !!v.chat });
    } catch { /* storage unavailable */ }
  }, []);
  const toggle = (k: keyof Panels) => setP((cur) => {
    const next = { ...cur, [k]: !cur[k] };
    try { localStorage.setItem(PANELS_KEY, JSON.stringify(next)); } catch { /* storage unavailable */ }
    return next;
  });
  return [p, toggle];
}

/** True below the desktop breakpoint (1024px), where the side panels stack and chat opens as a sheet. */
function useIsBelowLg() {
  const [below, setBelow] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 1023px)");
    const on = () => setBelow(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return below;
}
