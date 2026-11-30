import { useEffect, useRef, useState } from "react";
import { ArrowUp } from "lucide-react";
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
};

export function DriniChat({ msgs, busy, onSend, drafts = [], current, onRestore, chips, left }: Props) {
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

  return (
    <aside id="chat" className="flex h-full scroll-mt-20 min-h-[520px] flex-col rounded-[20px] bg-ink p-4 text-cream">
      <div className="flex items-center gap-3 border-b border-cream/10 pb-4">
        <div className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-primary"><Spark className="h-4 w-4" /></div>
        <div>
          <p className="font-display text-lg font-semibold leading-tight">Drini</p>
          <p className="text-xs text-cream/60">{t("chat.sub")}</p>
        </div>
      </div>

      {drafts.length > 1 && (
        <div className="border-b border-cream/10 py-3">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-cream/50">{t("chat.drafts")}</p>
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
                  className={`rounded-full px-2.5 py-1 text-xs transition-colors ${on ? "bg-gold text-ink" : "border border-cream/20 text-cream/80 hover:border-gold hover:text-gold"}`}
                >
                  {d.n}{on ? ` · ${t("chat.current")}` : ""}
                </button>
              );
            })}
          </div>
          {drafts.find((d) => d.n === current)?.label && (
            <p className="mt-2 line-clamp-2 text-xs text-cream/55">“{drafts.find((d) => d.n === current)?.label}”</p>
          )}
        </div>
      )}

      <div className="flex-1 space-y-3 overflow-y-auto py-4 lg:max-h-[520px]">
        {msgs.map((m, i) => (
          <div key={i} className={`flex ${m.from === "user" ? "justify-end" : "justify-start"}`}>
            <p className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${m.from === "user" ? "rounded-br-md bg-primary text-primary-foreground" : "rounded-bl-md bg-ink-soft text-cream"}`}>
              {m.key ? t(m.key) : m.text}
              {m.link && <> {m.link.to === "/login"
                ? <Link to="/login" search={{ redirect: "/studio" }} className="font-semibold text-gold underline underline-offset-2">{m.link.label}</Link>
                : <Link to="/pricing" className="font-semibold text-gold underline underline-offset-2">{m.link.label}</Link>}</>}
            </p>
          </div>
        ))}
        {busy && <p className="w-fit rounded-2xl rounded-bl-md bg-ink-soft px-3.5 py-2.5 text-sm text-cream/60">{t("form.arranging")}</p>}
        <div ref={end} />
      </div>

      <div className="flex flex-wrap gap-2 pb-3">
        {(chips?.length ? chips : [t("chat.q1"), t("chat.q2"), t("chat.q3")]).map((q) => (
          <button key={q} disabled={busy || out} onClick={() => send(q)} className="pill disabled:opacity-50 min-h-9 border border-cream/20 text-cream/90 transition-colors hover:border-gold hover:text-gold">{q}</button>
        ))}
      </div>

      {left && <p className={`pb-2 text-xs ${out ? "text-gold" : "text-cream/55"}`}>{out ? t("chat.none", { limit: left.limit }) : t("chat.left", { n: left.n, limit: left.limit })}</p>}
      <form onSubmit={(e) => { e.preventDefault(); send(text); }} className="flex items-center gap-2 rounded-xl bg-ink-soft p-1.5">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={out ? t("chat.limitPh") : t("chat.ph")}
          disabled={out}
          aria-label={t("chat.label")}
          className="min-h-11 flex-1 bg-transparent px-2.5 text-sm text-cream placeholder:text-cream/45 focus:outline-none"
        />
        <button type="submit" disabled={busy || out} aria-label={t("chat.send")} className="flex disabled:opacity-50 h-11 w-11 items-center justify-center rounded-[10px] bg-primary text-primary-foreground hover:bg-primary-hover">
          <ArrowUp className="h-4 w-4" />
        </button>
      </form>
    </aside>
  );
}
