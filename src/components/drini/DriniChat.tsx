import { useEffect, useRef, useState } from "react";
import { ArrowUp, PanelRightClose, PanelRightOpen } from "lucide-react";
import { Spark } from "./Logo";
import type { Draft, Msg } from "./useDrini";
import { useLang } from "@/lib/i18n";
import { Link } from "@tanstack/react-router";

type Props = {
  msgs: Msg[]; busy: boolean; onSend: (text: string) => void;
  /** Chat changes left for the current score (undefined = unknown). */
  left?: { n: number; limit: number } | undefined;
  /** Versions of the score on screen; clicking one goes back to it. */
  drafts?: Draft[]; current?: number; onRestore?: (n: number) => void;
  /** Suggestions that fit the score on screen. */
  chips?: string[];
  /** Desktop only: the panel folds into a narrow rail. */
  collapsed?: boolean; onToggle?: () => void;
};

export function DriniChat({ msgs, busy, onSend, drafts = [], current, onRestore, chips, left, collapsed = false, onToggle }: Props) {
  const out = left?.n === 0;
  const [text, setText] = useState("");
  const { t } = useLang();
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => { end.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }); }, [msgs, busy]);

  const send = (q: string) => {
    const v = q.trim();
    if (!v || busy || out) return;
    setText("");
    onSend(v);
  };

  const rail = (
    <aside className="hidden flex-col items-center gap-2 lg:flex">
      <button className="btn btn-quiet h-10 w-10 p-0" onClick={onToggle} aria-label={t("chat.expand")} title={t("chat.expand")}><PanelRightOpen className="h-4 w-4" /></button>
      <button className="relative flex h-10 w-10 items-center justify-center rounded-md bg-brass text-on-brass hover:bg-brass-hover" onClick={onToggle} aria-label={t("chat.expand")}>
        <Spark className="h-4 w-4" />
        {busy && <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 animate-pulse rounded-full border-2 border-background bg-ink" />}
      </button>
    </aside>
  );

  const full = (
    <aside id="chat" className="flex h-full min-h-[480px] scroll-mt-20 flex-col rounded-[var(--radius-card)] border border-border bg-paper text-ink">
      <div className="flex items-center gap-3 border-b border-border px-4 py-3">
        <div className="flex h-8 w-8 items-center justify-center rounded-md bg-brass text-on-brass"><Spark className="h-3.5 w-3.5" /></div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold leading-tight">Drini</p>
          <p className="text-xs text-graphite">{t("chat.sub")}</p>
        </div>
        {onToggle && <button className="btn btn-quiet hidden h-8 w-8 min-h-8 p-0 lg:inline-flex" onClick={onToggle} aria-label={t("chat.collapse")} title={t("chat.collapse")}><PanelRightClose className="h-4 w-4" /></button>}
      </div>

      {drafts.length > 1 && (
        <div className="border-b border-border px-4 py-3">
          <p className="label-caps">{t("chat.drafts")}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {drafts.map((d) => {
              const on = d.n === current;
              return (
                <button
                  key={d.n}
                  type="button"
                  disabled={busy || on}
                  onClick={() => onRestore?.(d.n)}
                  title={d.label || d.score.title}
                  aria-pressed={on}
                  className="pill pill-select meta px-2.5 py-1 text-ink disabled:cursor-default"
                >
                  {d.n}{on ? ` · ${t("chat.current")}` : ""}
                </button>
              );
            })}
          </div>
          {drafts.find((d) => d.n === current)?.label && (
            <p className="mt-2 line-clamp-2 text-xs text-graphite">“{drafts.find((d) => d.n === current)?.label}”</p>
          )}
        </div>
      )}

      <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4 lg:max-h-[520px]" aria-live="polite">
        {msgs.map((m, i) => (
          <div key={i} className={`flex ${m.from === "user" ? "justify-end" : "justify-start"}`}>
            <p className={`max-w-[88%] rounded-lg px-3 py-2 text-sm leading-relaxed ${m.from === "user" ? "bg-ink text-paper" : "border border-border bg-background text-ink"}`}>
              {m.key ? t(m.key) : m.text}
              {m.link && <> {m.link.to === "/login"
                ? <Link to="/login" search={{ redirect: "/studio" }} className="font-semibold underline decoration-brass underline-offset-2">{m.link.label}</Link>
                : <Link to="/pricing" className="font-semibold underline decoration-brass underline-offset-2">{m.link.label}</Link>}</>}
            </p>
          </div>
        ))}
        {busy && (
          <p className="flex w-fit items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-sm text-graphite">
            <span className="flex gap-1" aria-hidden>{[0, 1, 2].map((i) => <span key={i} className="h-1.5 w-1.5 animate-bounce rounded-full bg-brass" style={{ animationDelay: `${i * 120}ms` }} />)}</span>
            {t("form.arranging")}
          </p>
        )}
        <div ref={end} />
      </div>

      <div className="flex flex-wrap gap-1.5 px-4 pb-3">
        {(chips?.length ? chips : [t("chat.q1"), t("chat.q2"), t("chat.q3")]).map((q) => (
          <button key={q} disabled={busy || out} onClick={() => send(q)} className="pill pill-select min-h-8 text-graphite hover:text-ink disabled:opacity-50">{q}</button>
        ))}
      </div>

      <div className="border-t border-border p-3">
        {left && <p className={`meta pb-2 text-[0.6875rem] ${out ? "text-warning" : ""}`}>{out ? t("chat.none", { limit: left.limit }) : t("chat.left", { n: left.n, limit: left.limit })}</p>}
        <form onSubmit={(e) => { e.preventDefault(); send(text); }} className="flex items-center gap-2 rounded-md border border-input bg-paper p-1 focus-within:border-brass focus-within:ring-3 focus-within:ring-brass-soft">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={out ? t("chat.limitPh") : t("chat.ph")}
            disabled={out}
            aria-label={t("chat.label")}
            className="min-h-9 flex-1 bg-transparent px-2 text-sm text-ink placeholder:text-graphite focus:outline-none"
          />
          <button type="submit" disabled={busy || out || !text.trim()} aria-label={t("chat.send")} className="flex h-9 w-9 items-center justify-center rounded-md bg-ink text-paper hover:bg-ink-soft disabled:opacity-40 active:scale-95">
            <ArrowUp className="h-4 w-4" />
          </button>
        </form>
      </div>
    </aside>
  );
  return collapsed ? <>{rail}<div className="lg:hidden">{full}</div></> : full;
}
