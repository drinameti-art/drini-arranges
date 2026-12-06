// The check step after humming: the notes the app heard on a small staff, with buttons to fix a
// wrong note or length, and the tempo and key, before Drini arranges it.
import { useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronUp, Trash2 } from "lucide-react";
import { melodyAbc, midiName, type MelodyItem } from "@/lib/melody";
import { keyName, noteName, useLang } from "@/lib/i18n";

const LENS: { len: number; sym: string }[] = [
  { len: 1, sym: "𝅘𝅥𝅯" }, { len: 2, sym: "♪" }, { len: 3, sym: "♪." }, { len: 4, sym: "♩" },
  { len: 6, sym: "♩." }, { len: 8, sym: "𝅗𝅥" }, { len: 12, sym: "𝅗𝅥." }, { len: 16, sym: "𝅝" },
];
const KEYS = ["C", "Db", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"].flatMap((k) => [`${k} major`, `${k} minor`]);
const sym = (len: number) => LENS.find((l) => l.len === len)?.sym ?? `${len}/16`;

type Props = { items: MelodyItem[]; bpm: number; melodyKey: string; onChange: (items: MelodyItem[], bpm: number, key: string) => void };

export function MelodyCheck({ items, bpm, melodyKey, onChange }: Props) {
  const { t, lang } = useLang();
  const [sel, setSel] = useState<number | null>(null);
  const staff = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    void import("abcjs").then((mod) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const abcjs = (mod as any).default ?? mod;
      if (!alive || !staff.current) return;
      abcjs.renderAbc(staff.current, melodyAbc(items, melodyKey, bpm), { responsive: "resize", add_classes: true, paddingtop: 0, paddingbottom: 0 });
    });
    return () => { alive = false; };
  }, [items, melodyKey, bpm]);

  const set = (i: number, it: MelodyItem | null) => {
    const next = items.slice();
    if (it) next[i] = it; else next.splice(i, 1);
    onChange(next, bpm, melodyKey);
    if (!it) setSel(null);
  };
  const cur = sel !== null ? items[sel] : undefined;
  const label = (it: MelodyItem) => (it.midi < 0 ? t("rec.rest") : noteName(midiName(it.midi).replace(/-?\d+$/, ""), lang));

  return (
    <div className="mt-3 rounded-xl border border-border bg-paper p-3 text-left">
      <p className="text-sm font-medium text-ink">{t("rec.check")}</p>
      <p className="text-xs text-graphite">{t("rec.checkHint")}</p>
      <div ref={staff} className="mt-2 w-full" />
      <div className="mt-2 flex flex-wrap gap-1.5">
        {items.slice(0, 64).map((it, i) => (
          <button
            key={i}
            type="button"
            onClick={() => setSel(sel === i ? null : i)}
            className={`flex h-9 min-w-9 items-center justify-center gap-1 rounded-lg px-1.5 font-display text-sm font-semibold ${sel === i ? "bg-ink text-cream" : it.midi < 0 ? "bg-muted text-graphite" : "bg-beige text-ink"}`}
          >
            {label(it)}<span className="text-xs opacity-70">{sym(it.len)}</span>
          </button>
        ))}
      </div>
      {cur && sel !== null && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5 rounded-lg bg-background p-2">
          {cur.midi >= 0 && (
            <>
              <button type="button" className="btn btn-ghost h-9 px-2" aria-label={t("rec.up")} onClick={() => set(sel, { ...cur, midi: cur.midi + 1 })}><ChevronUp className="h-4 w-4" /></button>
              <button type="button" className="btn btn-ghost h-9 px-2" aria-label={t("rec.down")} onClick={() => set(sel, { ...cur, midi: cur.midi - 1 })}><ChevronDown className="h-4 w-4" /></button>
            </>
          )}
          {LENS.map((l) => (
            <button key={l.len} type="button" onClick={() => set(sel, { ...cur, len: l.len })}
              className={`h-9 min-w-9 rounded-lg px-1.5 text-base ${cur.len === l.len ? "bg-ink text-cream" : "bg-beige text-ink"}`}>{l.sym}</button>
          ))}
          <button type="button" className="btn btn-ghost h-9 px-2 text-warning" aria-label={t("rec.del")} onClick={() => set(sel, null)}><Trash2 className="h-4 w-4" /></button>
        </div>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
        <label className="flex items-center gap-2">
          <span className="text-graphite">{t("rec.tempo")}</span>
          <input type="number" min={40} max={180} value={bpm} className="field h-9 w-20 py-1"
            onChange={(e) => onChange(items, Math.min(180, Math.max(40, Number(e.target.value) || bpm)), melodyKey)} />
        </label>
        <label className="flex items-center gap-2">
          <span className="text-graphite">{t("rec.key")}</span>
          <select className="field h-9 py-1" value={melodyKey} onChange={(e) => onChange(items, bpm, e.target.value)}>
            {KEYS.map((k) => <option key={k} value={k}>{keyName(k, lang)}</option>)}
          </select>
        </label>
      </div>
    </div>
  );
}

/** The metronome switch and tempo, shown before recording. */
export function MetronomeControl({ value, onChange, disabled }: { value: { on: boolean; bpm: number }; onChange: (v: { on: boolean; bpm: number }) => void; disabled?: boolean }) {
  const { t } = useLang();
  return (
    <div className="flex flex-wrap items-center gap-3 text-sm">
      <label className="flex cursor-pointer items-center gap-2">
        <input type="checkbox" checked={value.on} disabled={disabled} onChange={(e) => onChange({ ...value, on: e.target.checked })} />
        <span className="text-ink">{t("rec.metro")}</span>
      </label>
      {value.on && (
        <label className="flex items-center gap-2">
          <span className="text-graphite">{t("rec.tempo")}</span>
          <input type="number" min={40} max={180} value={value.bpm} disabled={disabled} className="field h-9 w-20 py-1"
            onChange={(e) => onChange({ ...value, bpm: Number(e.target.value) })} />
        </label>
      )}
      {value.on && <span className="text-xs text-graphite">{t("rec.metroHint")}</span>}
    </div>
  );
}
