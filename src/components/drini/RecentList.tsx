import { Music2, PanelLeftClose, PanelLeftOpen, Plus } from "lucide-react";
import { DEMOS } from "./demo";
import { relativeDay, useLibrary, type SavedScore } from "./library";
import { keyName, optionLabel, useLang } from "@/lib/i18n";

type Props = {
  selectedId: string | null; onOpen: (s: SavedScore) => void; onNew: () => void;
  /** Open a ready-made example (no AI, not saved). */
  onExample?: (abc: string) => void;
  /** Desktop only: the list folds into a narrow rail. */
  collapsed?: boolean; onToggle?: () => void;
};

const EXAMPLES = ["quartet", "pianostrings", "satb", "solopiano"] as const;

export function RecentList({ selectedId, onOpen, onNew, onExample, collapsed = false, onToggle }: Props) {
  const library = useLibrary();
  const { t, lang } = useLang();
  const rail = (
    <aside className="hidden flex-col items-center gap-2 lg:flex">
      <button className="btn btn-quiet h-10 w-10 p-0" onClick={onToggle} aria-label={t("recent.expand")} title={t("recent.expand")}><PanelLeftOpen className="h-4 w-4" /></button>
      <button className="btn btn-ink h-10 w-10 p-0" onClick={onNew} aria-label={t("recent.new")} title={t("recent.new")}><Plus className="h-4 w-4" /></button>
    </aside>
  );
  const full = (
    <aside className="space-y-3">
      <button className="btn btn-ink w-full" onClick={onNew}><Plus className="h-4 w-4" />{t("recent.new")}</button>
      <div className="flex items-center justify-between pt-3">
        <p className="label-caps px-1">{t("recent.title")}</p>
        {onToggle && <button className="btn btn-quiet hidden h-8 w-8 min-h-8 p-0 lg:inline-flex" onClick={onToggle} aria-label={t("recent.collapse")} title={t("recent.collapse")}><PanelLeftClose className="h-4 w-4" /></button>}
      </div>
      {library.length === 0 ? (
        <div className="space-y-5">
          <p className="px-1 text-sm leading-relaxed text-graphite">{t("recent.empty")}</p>
          <div className="rounded-lg border border-border bg-paper p-4">
            <p className="label-caps">{t("recent.how")}</p>
            <ol className="mt-3 space-y-3">
              {(["recent.step1", "recent.step2", "recent.step3"] as const).map((k, i) => (
                <li key={k} className="flex gap-3 text-sm leading-snug text-ink">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center meta rounded-full border border-input text-[11px] text-ink">{i + 1}</span>
                  {t(k)}
                </li>
              ))}
            </ol>
          </div>
          {onExample && (
            <div>
              <p className="label-caps px-1">{t("recent.examples")}</p>
              <ul className="mt-2 space-y-1.5">
                {EXAMPLES.map((id) => (
                  <li key={id}>
                    <button onClick={() => onExample(DEMOS[id]!.abc)} className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm text-ink hover:bg-paper">
                      <Music2 className="h-4 w-4 text-graphite" />{optionLabel(DEMOS[id]!.label, lang)}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      ) : (
        <ul className="space-y-1">
          {library.slice(0, 8).map((a) => {
            const on = a.id === selectedId;
            return (
              <li key={a.id}>
                <button
                  onClick={() => onOpen(a)}
                  className={`relative w-full rounded-md border px-3 py-2.5 text-left ${on ? "border-border bg-paper before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:rounded-full before:bg-brass" : "border-transparent hover:bg-paper"}`}
                >
                  <p className="truncate text-sm font-medium text-ink">{a.title}</p>
                  <p className="meta mt-0.5 truncate text-[0.6875rem]">{[relativeDay(a.createdAt), keyName(a.key, lang), optionLabel(a.ensemble, lang)].filter(Boolean).join(" · ")}</p>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </aside>
  );
  return collapsed ? <>{rail}<div className="lg:hidden">{full}</div></> : full;
}
