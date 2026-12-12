import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowUpDown, ChevronDown, Download, History, Pause, Play, Check, AlertTriangle, Lightbulb, MessageSquare, Redo2, SlidersHorizontal, Undo2, ZoomIn, ZoomOut } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { toast } from "sonner";
import type { Check as CheckItem } from "@/lib/abc-check";
import { ScoreSheet, type ScoreSheetHandle, type PlayOptions } from "./ScoreSheet";
import { bytesToBase64, saveShopDraft } from "@/lib/shop-draft";
import { useShopAccount } from "./SheetShop";
import { useNavigate } from "@tanstack/react-router";
import { COPYRIGHT, scorePdfBytes, downloadAbc, downloadMidi, downloadMusicXml, downloadPartsPdf, downloadPdf, fileSlug, printScore, scoreParts } from "@/lib/abc-tools";
import { checkLabel, keyName, useLang } from "@/lib/i18n";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Score } from "./useDrini";

type Props = {
  score: Score;
  /** The ensemble and level the score was made for (for "Sell in shop"). */
  meta?: { ensemble: string; level: string } | undefined;
  checks: CheckItem[];
  draft: number;
  refreshing: boolean;
  onTranspose: (semitones: number, label: string) => void;
  /** Step back / forward through the versions of this score. */
  onUndo?: () => void;
  onRedo?: () => void;
  canUndo?: boolean;
  canRedo?: boolean;
  /** Every version of this score, oldest first, and a way to jump to one. */
  versions?: { n: number; label: string; at?: number | undefined }[];
  onJump?: (n: number) => void;
  /** Phones: the bottom bar's Chat button opens Drini's chat. */
  onChat?: () => void;
  chatBusy?: boolean;
};

const steps = [
  { n: 1, label: "step.up1" },
  { n: -1, label: "step.down1" },
  { n: 2, label: "step.up2" },
  { n: -2, label: "step.down2" },
  { n: 12, label: "step.up12" },
  { n: -12, label: "step.down12" },
] as const;

/** "just now", "5 min ago", "2 h ago", or a date. */
function ago(at: number, lang: string): string {
  const s = Math.max(0, (Date.now() - at) / 1000);
  const sq = lang === "sq";
  if (s < 60) return sq ? "tani" : "just now";
  if (s < 3600) return sq ? `${Math.round(s / 60)} min më parë` : `${Math.round(s / 60)} min ago`;
  if (s < 86400) return sq ? `${Math.round(s / 3600)} orë më parë` : `${Math.round(s / 3600)} h ago`;
  return new Date(at).toLocaleDateString(sq ? "sq" : "en", { day: "numeric", month: "short" });
}

export function ScoreCard({ score, checks, draft, refreshing, onTranspose, onUndo, onRedo, canUndo = false, canRedo = false, versions = [], onJump, meta, onChat, chatBusy = false }: Props) {
  const shopAccount = useShopAccount();
  const navigate = useNavigate();
  // admin only: turn this score into a shop product (PDF + listening preview), then finish on the admin page
  const sellInShop = async () => {
    try {
      const pdfBytes = await scorePdfBytes(score.title, score.abc);
      const ok = saveShopDraft({
        title: score.title, ensemble: meta?.ensemble ?? "", level: meta?.level ?? "Intermediate",
        description: "", abc: score.abc, pdf: bytesToBase64(pdfBytes),
      });
      if (ok) void navigate({ to: "/shop/admin" });
    } catch { toast.error(t("shop.error")); }
  };
  const [started, setStarted] = useState(false);
  const sheet = useRef<ScoreSheetHandle>(null);
  const [playing, setPlaying] = useState(false);
  const { t, lang } = useLang();

  const [progress, setProgress] = useState(0);
  const [bar, setBar] = useState(0);
  const [checksOpen, setChecksOpen] = useState(false);
  // Zoom of the score box (buttons, or two fingers on a phone).
  const [zoom, setZoom] = useState(1);
  const pinch = useRef<{ d: number; z: number } | null>(null);
  const clampZoom = (z: number) => Math.min(1.8, Math.max(0.6, Math.round(z * 20) / 20));
  const head = useRef<HTMLDivElement>(null);

  // A new score replaces the old one: stop playback and start fresh next time.
  useEffect(() => {
    setPlaying(false);
    setStarted(false);
    setProgress(0);
    setBar(0);
    setChecksOpen(false);
  }, [score.abc]);

  // Practice settings: tempo, muted players, loop, count-in. Changing them stops playback; Play starts with the new ones.
  const parts = useMemo(() => scoreParts(score.abc), [score.abc]);
  const [tempo, setTempo] = useState(100);
  const [muted, setMuted] = useState<string[]>([]);
  const [loopOn, setLoopOn] = useState(false);
  const [from, setFrom] = useState(1);
  const [to, setTo] = useState(Math.min(4, score.bars || 4));
  const [countIn, setCountIn] = useState(false);
  useEffect(() => { setMuted([]); setLoopOn(false); setFrom(1); setTo(Math.min(4, score.bars || 4)); }, [score.abc, score.bars]);
  const changed = () => { if (started) { sheet.current?.stop(); setPlaying(false); setStarted(false); } };
  const playOptions = (): PlayOptions => ({
    tempo,
    muted: parts.filter((p) => muted.includes(p.name)).flatMap((p) => p.ids),
    loop: loopOn ? { from: Math.max(1, Math.min(from, to)), to: Math.max(from, to) } : null,
    countIn,
  });

  const toggle = async () => {
    if (playing) { sheet.current?.pause(); setPlaying(false); return; }
    setPlaying(true);
    if (started) sheet.current?.resume();
    else { setStarted(true); await sheet.current?.play(playOptions()); }
  };

  const midi = async () => {
    try {
      await downloadMidi(score.abc, fileSlug(score.title));
      toast(t("dl.midiDone"));
    } catch {
      toast(t("dl.failed"));
    }
  };

  const musicXml = async () => {
    try {
      await downloadMusicXml(score.abc, score.title, fileSlug(score.title));
      toast(t("dl.xmlDone"));
    } catch {
      toast(t("dl.failed"));
    }
  };

  const metaLine = [t("score.by"), keyName(score.key, lang), score.meter, t("score.bars", { n: score.bars })].filter(Boolean).join(" · ");
  const print = () => void printScore(score.title, metaLine, score.abc);
  const pdf = async (only?: string[]) => {
    toast(t("dl.pdfWorking"));
    try {
      if (only === undefined) await downloadPdf(score.title, score.abc, fileSlug(score.title));
      else await downloadPartsPdf(score.title, score.abc, fileSlug(score.title), only.length ? only : undefined);
      toast(t("dl.pdfDone"));
    } catch {
      toast(t("dl.failed"));
    }
  };

  const highlights = score.notes.map((n) => ({ bar: n.bar, label: `${t("score.note", { n: n.bar })}: ${n.text}` }));

  const failed = checks.filter((c) => !c.ok);
  const tipCount = score.notes.length;
  const zoomBtn = "flex h-8 w-8 items-center justify-center rounded-md text-graphite hover:bg-beige hover:text-ink disabled:opacity-40";

  const transposeMenu = (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button className="btn btn-quiet min-h-9 px-2.5" disabled={refreshing} title={t("score.transpose")}><ArrowUpDown className="h-4 w-4" /><span className="hidden sm:inline">{t("score.transpose")}</span></button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        <DropdownMenuLabel className="font-mono text-xs font-normal">{t("score.now", { key: keyName(score.key, lang) })}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {steps.map((st) => (
          <DropdownMenuItem key={st.n} onSelect={() => onTranspose(st.n, t(st.label))}>{t(st.label)}</DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );

  const practicePanel = (
    <div className="grid gap-4 text-sm">
      <label className="flex flex-col gap-1.5">
        <span className="flex items-center justify-between font-medium text-ink">{t("pt.tempo")}<span className="meta text-ink">{tempo}%</span></span>
        <input type="range" min={50} max={150} step={5} value={tempo} onChange={(e) => { setTempo(Number(e.target.value)); changed(); }} className="accent-[#14171E]" />
      </label>
      <div className="flex flex-col gap-2">
        <label className="flex flex-wrap items-center gap-2">
          <input type="checkbox" className="accent-[#14171E]" checked={loopOn} onChange={(e) => { setLoopOn(e.target.checked); changed(); }} />
          <span className="font-medium text-ink">{t("pt.loop")}</span>
          <input type="number" min={1} max={score.bars || 999} value={from} onChange={(e) => { setFrom(Number(e.target.value) || 1); changed(); }} className="field meta min-h-8 w-16 px-2 py-1 text-ink" aria-label={t("pt.from")} />
          <span className="text-graphite">–</span>
          <input type="number" min={1} max={score.bars || 999} value={to} onChange={(e) => { setTo(Number(e.target.value) || 1); changed(); }} className="field meta min-h-8 w-16 px-2 py-1 text-ink" aria-label={t("pt.to")} />
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" className="accent-[#14171E]" checked={countIn} disabled={loopOn} onChange={(e) => { setCountIn(e.target.checked); changed(); }} />
          <span className={loopOn ? "text-graphite" : "text-ink"}>{t("pt.countIn")}</span>
        </label>
      </div>
      {parts.length > 1 && (
        <div className="border-t border-border pt-3">
          <span className="label-caps">{t("pt.parts")}</span>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {parts.map((p) => {
              const on = !muted.includes(p.name);
              return (
                <span key={p.name} className={`inline-flex items-center gap-1 rounded-full border py-0.5 pl-2.5 pr-1 text-xs ${on ? "border-input bg-paper text-ink" : "border-border bg-beige text-graphite line-through"}`}>
                  <button type="button" onClick={() => { setMuted((m) => (on ? (m.length + 1 >= parts.length ? m : [...m, p.name]) : m.filter((x) => x !== p.name))); changed(); }} aria-pressed={!on}>
                    {p.name}
                  </button>
                  <button type="button" className="rounded-full px-1.5 py-0.5 text-[0.6875rem] text-graphite no-underline hover:bg-beige hover:text-ink" onClick={() => { setMuted(parts.filter((x) => x.name !== p.name).map((x) => x.name)); changed(); }}>
                    {t("pt.solo")}
                  </button>
                </span>
              );
            })}
            {muted.length > 0 && (
              <button type="button" className="rounded-full border border-border px-2.5 py-0.5 text-xs text-graphite hover:text-ink" onClick={() => { setMuted([]); changed(); }}>{t("pt.all")}</button>
            )}
          </div>
        </div>
      )}
      <p className="text-xs text-graphite">{t("pt.hint")}</p>
    </div>
  );

  return (
    <section id="score" className={`print-area scroll-mt-20 card-paper transition-opacity ${refreshing ? "opacity-50" : ""}`}>
      <div className="px-4 pt-4 sm:px-5 sm:pt-5 md:px-6 md:pt-6">
        <h2 className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[1.625rem] leading-tight text-ink md:text-[1.875rem]">
          {score.title}
          {score.example && <span className="pill border-border bg-background font-sans text-xs font-medium text-graphite">{t("score.example")}</span>}
        </h2>
        <p className="meta mt-1.5">
          {[t("score.by"), keyName(score.key, lang), score.meter, t("score.bars", { n: score.bars }), t("score.draft", { n: draft })].filter(Boolean).join(" · ")}
        </p>
      </div>

      {/* the toolbar stays at the top of the screen while the score is read */}
      <div ref={head} className="no-print sticky top-0 z-20 mt-4 border-y border-border bg-paper/95 backdrop-blur supports-[backdrop-filter]:bg-paper/85">
        <div className="flex flex-wrap items-center gap-1 px-2 py-1.5 sm:px-3 sm:py-2 md:px-4">
          <button className="btn btn-accent min-h-9 min-w-24 px-3" onClick={toggle} aria-pressed={playing}>
            {playing ? <Pause className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 fill-current" />}
            {playing ? t("score.pause") : t("score.play")}
          </button>
          <span className="meta ml-2 min-w-[5.5rem] text-ink" aria-live="off">
            {started && bar > 0 ? t("score.barOf", { n: bar, total: score.bars }) : t("score.bars", { n: score.bars })}
          </span>
          <span className="mx-1 hidden h-5 w-px bg-border sm:block" aria-hidden />
          <Popover>
            <PopoverTrigger asChild>
              <button className="btn btn-quiet min-h-9 px-2.5" title={t("pt.practice")}>
                <SlidersHorizontal className="h-4 w-4" /><span className="hidden sm:inline">{t("pt.practice")}</span>
                <span className="meta">{tempo}%</span>
              </button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-[min(22rem,calc(100vw-2rem))] rounded-lg p-4">{practicePanel}</PopoverContent>
          </Popover>
          {onUndo && (
            <div className="flex items-center">
              <button className="btn btn-quiet min-h-9 px-2.5" onClick={onUndo} disabled={!canUndo} title={t("score.undo")} aria-label={t("score.undo")}><Undo2 className="h-4 w-4" /><span className="hidden xl:inline">{t("score.undo")}</span></button>
              <button className="btn btn-quiet min-h-9 px-2.5" onClick={onRedo} disabled={!canRedo} title={t("score.redo")} aria-label={t("score.redo")}><Redo2 className="h-4 w-4" /></button>
              {versions.length > 1 && onJump && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button className="btn btn-quiet min-h-9 px-2.5" disabled={refreshing} title={t("hist.title")} aria-label={t("hist.title")}><History className="h-4 w-4" /><span className="meta text-xs text-graphite">{versions.findIndex((v) => v.n === draft) + 1}/{versions.length}</span></button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" className="max-h-80 w-72 overflow-y-auto">
                    <DropdownMenuLabel className="font-mono text-xs font-normal">{t("hist.title")} · {t("hist.hint")}</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    {[...versions].reverse().map((v, i) => {
                      const on = v.n === draft;
                      const num = versions.length - i;
                      return (
                        <DropdownMenuItem key={v.n} onSelect={() => { if (!on) onJump(v.n); }} className="flex items-start gap-2">
                          <span className="meta w-6 shrink-0 pt-0.5 text-xs text-graphite">{num}</span>
                          <span className="min-w-0 flex-1">
                            <span className={`block truncate text-sm ${on ? "font-semibold text-ink" : "text-ink"}`}>{v.label || t(num === 1 ? "hist.first" : "hist.change")}</span>
                            {v.at ? <span className="meta block text-[11px] text-graphite">{ago(v.at, lang)}</span> : null}
                          </span>
                          {on && <Check className="mt-0.5 h-4 w-4 shrink-0" aria-label={t("chat.current")} />}
                        </DropdownMenuItem>
                      );
                    })}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>
          )}
          {transposeMenu}
          <div className="ml-auto flex items-center gap-1">
            <div className="hidden items-center rounded-md border border-border sm:flex">
              <button type="button" className={zoomBtn} aria-label={t("score.zoomOut")} disabled={zoom <= 0.6} onClick={() => setZoom((z) => clampZoom(z - 0.1))}><ZoomOut className="h-4 w-4" /></button>
              <button type="button" className="meta min-w-12 text-center text-ink hover:text-brass-ink" title="100%" onClick={() => setZoom(1)}>{Math.round(zoom * 100)}%</button>
              <button type="button" className={zoomBtn} aria-label={t("score.zoomIn")} disabled={zoom >= 1.8} onClick={() => setZoom((z) => clampZoom(z + 0.1))}><ZoomIn className="h-4 w-4" /></button>
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="btn btn-primary min-h-9 px-3"><Download className="h-4 w-4" />{t("score.export")}<ChevronDown className="h-3.5 w-3.5 opacity-70" /></button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-52">
                <DropdownMenuItem onSelect={() => void pdf()}>{t("dl.pdf")}</DropdownMenuItem>
                <DropdownMenuItem onSelect={print}>{t("dl.print")}</DropdownMenuItem>
                {parts.length > 1 && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuLabel className="label-caps">{t("dl.parts")}</DropdownMenuLabel>
                    <DropdownMenuItem onSelect={() => void pdf([])}>{t("dl.allParts")}</DropdownMenuItem>
                    {parts.map((p) => (
                      <DropdownMenuItem key={p.name} onSelect={() => void pdf([p.name])}>{p.label}</DropdownMenuItem>
                    ))}
                  </>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => void musicXml()}>{t("dl.xml")}</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => void midi()}>{t("dl.midi")}</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => downloadAbc(score.abc, fileSlug(score.title))}>{t("dl.abc")}</DropdownMenuItem>
                {shopAccount.data?.admin && !score.example && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuLabel className="label-caps">Admin</DropdownMenuLabel>
                    <DropdownMenuItem onSelect={() => void sellInShop()}>{t("shop.sell")}</DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
        {/* position in the piece: a thin brass line; click or use the arrow keys to jump */}
        <div
          role="slider"
          tabIndex={started ? 0 : -1}
          aria-label={t("score.position")}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress * 100)}
          aria-disabled={!started}
          className={`group relative -mb-px h-[3px] ${started ? "cursor-pointer" : ""}`}
          onClick={(e) => {
            if (!started) return;
            const r = e.currentTarget.getBoundingClientRect();
            sheet.current?.seek((e.clientX - r.left) / r.width);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight") sheet.current?.seek(progress + 0.05);
            if (e.key === "ArrowLeft") sheet.current?.seek(progress - 0.05);
          }}
        >
          <span className="absolute -inset-y-2 inset-x-0" aria-hidden />
          <div className="absolute inset-y-0 left-0 bg-brass transition-[width] duration-200 ease-linear" style={{ width: `${progress * 100}%` }} />
          {started && <div className="absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-brass opacity-0 ring-2 ring-paper transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" style={{ left: `${progress * 100}%` }} />}
        </div>
      </div>

      <div className="px-1 pb-3 pt-3 sm:px-3 sm:pt-4 md:px-5">
        <div
          className="score-scroll overflow-x-auto rounded-md bg-paper px-1 py-2"
          onTouchStart={(e) => {
            if (e.touches.length === 2) {
              const [a, b] = [e.touches[0]!, e.touches[1]!];
              pinch.current = { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), z: zoom };
            }
          }}
          onTouchMove={(e) => {
            if (e.touches.length !== 2 || !pinch.current) return;
            const [a, b] = [e.touches[0]!, e.touches[1]!];
            const d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
            setZoom(clampZoom((pinch.current.z * d) / pinch.current.d));
          }}
          onTouchEnd={() => { pinch.current = null; }}
          style={{ touchAction: "pan-x pan-y" }}
        >
          <div key={score.abc} className="mx-auto animate-in fade-in duration-500" style={{ width: `${Math.round(zoom * 100)}%`, minWidth: zoom > 1 ? `${Math.round(520 * zoom)}px` : undefined }}>
            <ScoreSheet ref={sheet} abc={score.abc} highlights={highlights} onProgress={setProgress} onBar={setBar} onEnded={() => { setPlaying(false); setStarted(false); setProgress(0); setBar(0); }} />
            <p className="meta mt-2 pb-1 text-center text-[0.6875rem]">{COPYRIGHT}</p>
          </div>
        </div>
      </div>

      {/* phones and tablets: a bottom bar with Play, where you are in the piece, and Drini's chat */}
      <div className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-border bg-paper/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        <div className="h-[3px] bg-beige"><div className="h-full bg-brass transition-[width] duration-200 ease-linear" style={{ width: `${progress * 100}%` }} /></div>
        <div className="mx-auto flex max-w-[920px] items-center gap-3 px-3 py-2">
          <button className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-brass text-on-brass active:scale-95" onClick={toggle} aria-label={playing ? t("score.pause") : t("score.play")}>
            {playing ? <Pause className="h-5 w-5 fill-current" /> : <Play className="h-5 w-5 fill-current" />}
          </button>
          <button type="button" className="min-w-0 flex-1 text-left" onClick={() => document.getElementById("score")?.scrollIntoView({ behavior: "smooth", block: "start" })}>
            <span className="block truncate font-display text-[0.9375rem] leading-tight text-ink">{score.title}</span>
            <span className="meta block text-[0.6875rem]">
              {started && bar > 0 ? t("score.barOf", { n: bar, total: score.bars }) : [keyName(score.key, lang), t("score.bars", { n: score.bars })].filter(Boolean).join(" · ")}
            </span>
          </button>
          {onChat && (
            <button type="button" onClick={onChat} className="btn btn-ghost relative min-h-11 px-3.5" aria-label={t("nav.mChat")}>
              <MessageSquare className="h-4 w-4" />{t("nav.mChat")}
              {chatBusy && <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 animate-pulse rounded-full border-2 border-paper bg-brass" />}
            </button>
          )}
        </div>
      </div>

      {(checks.length > 0 || tipCount > 0) && (
        <div className="no-print border-t border-border">
          <button
            type="button"
            className="flex w-full items-center gap-2 px-5 py-3 text-left text-sm hover:bg-background md:px-6"
            aria-expanded={checksOpen}
            onClick={() => setChecksOpen((v) => !v)}
          >
            {checks.length > 0 && (failed.length === 0
              ? <span className="flex items-center gap-1.5 text-success"><Check className="h-4 w-4" />{t("checks.allOk", { n: checks.length })}</span>
              : <span className="flex items-center gap-1.5 text-warning"><AlertTriangle className="h-4 w-4" />{t("checks.some", { n: failed.length })}</span>)}
            {checks.length > 0 && tipCount > 0 && <span className="text-graphite" aria-hidden>·</span>}
            {tipCount > 0 && <span className="flex items-center gap-1.5 text-graphite"><Lightbulb className="h-4 w-4" />{tipCount === 1 ? t("checks.tip1") : t("checks.tips", { n: tipCount })}</span>}
            <ChevronDown className={`ml-auto h-4 w-4 text-graphite transition-transform duration-200 ${checksOpen ? "rotate-180" : ""}`} />
          </button>
          {checksOpen && (
            <div className="animate-in fade-in slide-in-from-top-1 space-y-3 px-5 pb-5 duration-200 md:px-6">
              {checks.length > 0 && (
                <ul className="flex flex-wrap gap-1.5">
                  {[...failed, ...checks.filter((c) => c.ok)].map((c) => (
                    <li key={c.label} className={`pill ${c.ok ? "border-border text-graphite" : "border-warning/30 bg-warning-soft text-warning"}`}>
                      {c.ok ? <Check className="h-3.5 w-3.5 text-success" /> : <AlertTriangle className="h-3.5 w-3.5" />}{checkLabel(c.label, lang)}
                    </li>
                  ))}
                </ul>
              )}
              {tipCount > 0 && (
                <ul className="space-y-1.5">
                  {score.notes.map((n) => (
                    <li key={`${n.bar}-${n.text}`} className="flex gap-3 text-sm text-ink">
                      <span className="meta w-14 shrink-0 pt-0.5 text-brass-ink">{t("score.barShort", { n: n.bar })}</span>
                      <span className="leading-relaxed">{n.text}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
