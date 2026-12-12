import { useCallback, useEffect, useRef, useState } from "react";
import { arrange as arrangeFn, arrangeFromFile as arrangeFileFn, revise as reviseFn } from "@/lib/drini.functions";
import { checkAbc, type Check } from "@/lib/abc-check";
import { autoFix } from "@/lib/abc-autofix";
import { resolveRevision } from "@/lib/abc-merge";
import { keyName as abcKeyName, transposeAbc } from "@/lib/abc-tools";
import { getLang, tr } from "@/lib/i18n";
import { beamAbc } from "@/lib/abc-beam";
import { toAbc, type ImportedNote } from "@/lib/score-import";
import { sampleScoreAbc, studioExampleAbc } from "./data";
import type { ArrangeRequest } from "./ArrangeForm";
import { loadEnsemble, loadMelody, type StoredMelody } from "./useMelodyRecorder";
import { newId, saveScore, type SavedScore } from "./library";
import { demoFor } from "./demo";
import { FREE_PER_MONTH, getDemo, refreshUsage } from "./usage";
import { parseLimitError } from "@/lib/plan-limits";
import { supabase } from "@/integrations/supabase/client";

type DriniResult = Awaited<ReturnType<typeof arrangeFn>>;

/** How many versions of one score are kept. */
const MAX_VERSIONS = 50;
const historyKey = (id: string) => `drini:history:${id}`;
function loadHistory(id: string): { drafts: Draft[]; draft: number } | null {
  try {
    const raw = localStorage.getItem(historyKey(id));
    if (!raw) return null;
    const h = JSON.parse(raw) as { drafts?: Draft[]; draft?: number };
    return Array.isArray(h.drafts) && h.drafts.length && typeof h.draft === "number" ? { drafts: h.drafts, draft: h.draft } : null;
  } catch {
    return null;
  }
}
function saveHistory(id: string, drafts: Draft[], draft: number) {
  try {
    localStorage.setItem(historyKey(id), JSON.stringify({ drafts, draft }));
  } catch {
    // storage full: keep the newest half and try once more
    try { localStorage.setItem(historyKey(id), JSON.stringify({ drafts: drafts.slice(-Math.ceil(drafts.length / 2)), draft })); } catch { /* history stays in memory */ }
  }
}
type Arrangement = Extract<DriniResult, { ok: true }>["arrangement"];

/** A chat message; `key` marks built-in messages that are shown in the current language. */
export type Msg = { from: "user" | "drini"; text: string; key?: "chat.welcome"; link?: { to: "/pricing" | "/login"; label: string } };
export type Score = Pick<Arrangement, "title" | "key" | "meter" | "bars" | "abc" | "notes"> & { example?: boolean };
/** One version of the arrangement on screen, so the user can go back to an earlier draft. */
/** `label` says what changed (a chat request, "Up a tone"…; empty for the first version); `at` is when. */
export type Draft = { n: number; score: Score; checks: Check[]; label: string; at?: number };

const initialScore: Score = {
  title: "Greensleeves — String quartet",
  key: "A minor",
  meter: "3/4",
  bars: 16,
  abc: beamAbc(studioExampleAbc),
  notes: [
    { bar: 7, text: "E major under the melody: the G♯ in violin 1 leads back to A" },
    { bar: 10, text: "second phrase: a little louder (mf), same harmony" },
  ],
  example: true,
};

const defaultRequest: ArrangeRequest = {
  mode: "audio",
  prompt: "",
  ensemble: "Piano 4 hands",
  level: "Easy",
  key: "G major",
  style: "Lyrical",
  melody: null,
  upload: null,
};

type Meta = { ensemble: string; level: string; id: string };

// Revision tickets from the server, per score id: they carry how many chat changes are left.
const TICKETS = "drini.tickets";
type TicketInfo = { ticket: string; left: number; limit: number };
function loadTickets(): Record<string, TicketInfo> {
  try { return JSON.parse(localStorage.getItem(TICKETS) ?? "{}") as Record<string, TicketInfo>; } catch { return {}; }
}
function saveTicket(id: string, info: TicketInfo) {
  try {
    const all = loadTickets();
    all[id] = info;
    // keep the 200 most recent
    const keys = Object.keys(all);
    for (const k of keys.slice(0, Math.max(0, keys.length - 200))) delete all[k];
    localStorage.setItem(TICKETS, JSON.stringify(all));
  } catch { /* storage full or blocked */ }
}

/** All Studio state for talking to Drini: the current score, its checks, the chat and loading flags. */
export function useDrini() {
  const [score, setScore] = useState<Score>(initialScore);
  const [checks, setChecks] = useState<Check[]>([]);
  const [msgs, setMsgs] = useState<Msg[]>([{ from: "drini", text: "", key: "chat.welcome" }]);
  const [draft, setDraft] = useState(1);
  const [drafts, setDrafts] = useState<Draft[]>([{ n: 1, score: initialScore, checks: [], label: "", at: Date.now() }]);
  /** Record the score now on screen as a draft; a new arrangement starts the list again.
   *  Every earlier version stays in the list (restoring one never deletes the later ones). */
  const remember = (next: Score, nextChecks: Check[], label: string, fresh: boolean) => {
    setDrafts((list) => {
      const base = fresh ? [] : list;
      const n = (base[base.length - 1]?.n ?? 0) + 1;
      setDraft(n);
      return [...base, { n, score: next, checks: nextChecks, label, at: Date.now() }].slice(-MAX_VERSIONS);
    });
  };
  const [arranging, setArranging] = useState(false);
  const [revising, setRevising] = useState(false);
  const [left, setLeft] = useState<{ n: number; limit: number } | undefined>(undefined);
  const keepTicket = (id: string, r: { ticket?: string | undefined; revisionsLeft?: number | undefined }, isNew: boolean) => {
    if (!r.ticket || r.revisionsLeft === undefined) return;
    const prev = loadTickets()[id];
    const limit = isNew || !prev ? r.revisionsLeft : Math.max(prev.limit, r.revisionsLeft);
    saveTicket(id, { ticket: r.ticket, left: r.revisionsLeft, limit });
    if (current.current?.id === id || isNew) setLeft(limit >= 1000 ? undefined : { n: r.revisionsLeft, limit });
  };
  // which saved score is on screen, so revisions update it instead of adding a new one
  const current = useRef<Meta | null>(null);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const msgsRef = useRef(msgs);
  msgsRef.current = msgs;

  const say = (text: string, link?: Msg["link"]) => setMsgs((m) => [...m, link ? { from: "drini", text, link } : { from: "drini", text }]);

  /** Signed out and not in demo mode: explain, then go to sign-in (returning to the Studio). */
  const needSignIn = async () => {
    const { data } = await supabase.auth.getSession();
    if (data.session) return false;
    say(tr("usage.signIn", { max: FREE_PER_MONTH }), { to: "/login", label: tr("auth.signIn") });
    try { sessionStorage.setItem("drini:after-login", "/studio"); } catch { /* ignore */ }
    setTimeout(() => { window.location.assign("/login?redirect=%2Fstudio"); }, 1200);
    return true;
  };

  /** Explain a failed call: the plan limit, or a friendly retry. */
  const failed = (err: unknown) => {
    const lim = parseLimitError(err);
    if (!lim) { say(tr("msg.fail")); return; }
    const date = new Date(lim.resetsAt).toLocaleDateString(getLang() === "sq" ? "sq-AL" : "en-GB", { day: "numeric", month: "long", year: "numeric" });
    say(tr("usage.limit", { limit: lim.limit, plan: tr(lim.plan === "pro" ? "plan.pro" : lim.plan === "studio" ? "plan.studio" : "plan.free"), date }), { to: "/pricing", label: tr("usage.seePlans") });
    refreshUsage();
  };

  // Check the sample score once on load so the pills show real results.
  useEffect(() => {
    void checkAbc(initialScore.abc).then((r) => setChecks(r.checks)).catch(() => setChecks([]));
  }, []);

  const history = () =>
    msgsRef.current.filter((m) => m.text).slice(-10).map((m) => ({
      role: m.from === "user" ? ("user" as const) : ("assistant" as const),
      content: m.text.slice(0, 4000),
    }));

  /** Show a score and save it (used by AI results and demo mode). */
  const show = (next: Score, meta: Meta, result: Awaited<ReturnType<typeof checkAbc>>, label = "", fresh = true) => {
    setScore(next);
    setChecks(result.checks);
    current.current = { ...meta };
    setCurrentId(meta.id);
    saveScore({ ...next, ...meta, createdAt: Date.now() });
    remember(next, result.checks, label, fresh);
  };

  /**
   * Validate an AI result: merge a part-only revision into the score, fix simple mistakes in code,
   * and only if serious problems remain ask Drini to fix them once. Then show it.
   */
  const apply = useCallback(async (res: DriniResult, meta: Meta, isNew: boolean, label = "", base = "") => {
    keepTicket(meta.id, res, isNew);
    if (!res.ok) {
      const lim = /^REVISION_LIMIT:(\d+)/.exec(res.error);
      if (lim) { setLeft({ n: 0, limit: Number(lim[1]) }); say(tr("chat.none", { limit: lim[1]! })); return; }
      if (res.error === "FORMATION_LOCKED") { say(tr("chat.formation")); return; }
      if (res.error === "FIX_USED") return;
      if (res.error === "NO_TICKET") { say(tr("chat.noTicket")); return; }
      say(res.error + (/credit/i.test(res.error) ? tr("msg.credits") : ""));
      return;
    }
    const tidy = async (abc: string, from: string) => {
      const merged = resolveRevision(from, abc).abc;
      const fixed = await autoFix(beamAbc(merged)).catch(() => ({ abc: beamAbc(merged), fixes: [] as string[] }));
      return fixed.abc;
    };
    let a = { ...res.arrangement, abc: await tidy(res.arrangement.abc, base) };
    // teacher notes are practice tips, not a changelog of Drini's edits
    const tips = (n: typeof a.notes) => (n ?? []).filter((x) => !/→|->|\b(removing|removed|changed|changing|revised|replaced|corrected|instead of|now)\b/i.test(x.text)).slice(0, 4);
    a.notes = tips(a.notes);
    let result = await checkAbc(a.abc, meta.level);
    // voice-leading notes alone are not worth a second AI call
    const serious = (r: typeof result) => r.problems.filter((p) => !/^Voice-leading/i.test(p));
    if (serious(result).length) {
      try {
        const fix = await reviseFn({
          data: { abc: a.abc.slice(0, 20000), message: `Fix these problems: ${result.problems.join(" ")}`, history: [], level: meta.level, ticket: loadTickets()[meta.id]?.ticket, scoreId: meta.id, kind: "fix", lang: getLang() },
        });
        keepTicket(meta.id, fix, false);
        if (fix.ok) {
          const fixedAbc = await tidy(fix.arrangement.abc, a.abc);
          const fixed = await checkAbc(fixedAbc, meta.level);
          if (serious(fixed).length <= serious(result).length) {
            a = { ...fix.arrangement, abc: fixedAbc, summary: a.summary, notes: a.notes };
            result = fixed;
          }
        }
      } catch {
        // keep the first version and its check results
      }
    }
    if (result.checks[0]?.label === "Score didn't parse") { say(tr("msg.unreadable")); return; }
    show({ title: a.title, key: abcKeyName(a.abc) ?? a.key, meter: a.meter, bars: a.bars, abc: a.abc, notes: a.notes }, meta, result, label, isNew);
    if (isNew) refreshUsage();
    say(a.summary);
  }, []);

  /** Demo mode: show a ready-made or imported score locally, without AI. */
  const demo = useCallback(async (r: ArrangeRequest) => {
    let abc: string | null = null;
    let notes: Score["notes"] = [];
    let message = tr("demo.arranged", { ensemble: r.ensemble });
    const melody = r.mode === "audio" ? r.melody ?? loadMelody() : null;
    if (r.mode === "upload" && r.upload?.kind === "abc") { abc = r.upload.abc; message = tr("demo.source", { ensemble: r.ensemble }); }
    else if (melody) { abc = melodyToAbc(melody); message = tr("demo.melody", { ensemble: r.ensemble }); }
    else {
      if (r.mode === "upload" && r.upload) message = tr("demo.photo");
      const d = demoFor(r.ensemble);
      abc = d?.abc ?? sampleScoreAbc;
      notes = d?.notes ?? initialScore.notes;
    }
    abc = beamAbc(abc);
    const result = await checkAbc(abc);
    const title = /^T:(.*)$/m.exec(abc)?.[1]?.trim() || "Demo";
    const bars = (abc.match(/^\[V:[^\]]+\][^\n]*/m)?.[0].match(/\|/g)?.length ?? 8) - 0;
    const meter = /^M:(.*)$/m.exec(abc)?.[1]?.trim() ?? "4/4";
    show({ title, key: abcKeyName(abc) ?? "", meter, bars, abc, notes }, { id: newId(), ensemble: r.ensemble, level: r.level }, result);
    say(message);
  }, []);

  const arrange = useCallback(
    async (req?: ArrangeRequest) => {
      const r = req ?? { ...defaultRequest, ensemble: loadEnsemble() ?? defaultRequest.ensemble };
      const lang = getLang();
      if (getDemo()) {
        setArranging(true);
        try { await new Promise((ok) => setTimeout(ok, 700)); await demo(r); } finally { setArranging(false); }
        return;
      }
      if (await needSignIn()) return;
      const words = (r.lyrics ?? "").trim();
      const lyricsNote = words
        ? `\n\nLyrics to set under the melody (one syllable per note, hyphens between syllables of a word, in w: lines under the voice that sings them):\n${words.slice(0, 2000)}`
        : "";
      const text = r.prompt.trim();
      let description = text;
      if (r.mode === "audio") {
        const m = r.melody ?? loadMelody();
        if (!m) { say(tr("msg.needMelody")); return; }
        description =
          `Arrange this melody, transcribed from the user's recording (note, octave and length): ${m.text}. ` +
          `It sounds like ${m.key} at about ${m.bpm} BPM. Keep the melody's notes and rhythm (tidy obvious transcription slips), ` +
          `and use its key unless the requested key below says otherwise ("Keep original" means use the melody's key). ${text}`;
      } else if (r.mode === "upload") {
        const src = r.upload;
        if (!src) { say(tr("msg.needUpload")); return; }
        setArranging(true);
        try {
          const base = { ensemble: r.ensemble, level: r.level, key: r.key, style: r.style, description: (text + lyricsNote).slice(0, 4000), rights: !!r.rights, lang };
          const res = src.kind === "abc"
            ? await arrangeFn({ data: { ...base, source: src.abc.slice(0, 30000) } })
            : await arrangeFileFn({ data: { ...base, data: src.data, mediaType: src.mediaType as "image/jpeg" | "application/pdf", fileName: src.fileName.slice(0, 200) } });
          await apply(res, { id: newId(), ensemble: r.ensemble, level: r.level }, true);
        } catch (err) {
          if (parseLimitError(err)) failed(err); else say(tr("msg.uploadFail"));
        } finally {
          setArranging(false);
        }
        return;
      } else if (!text) {
        say(tr("msg.needText"));
        return;
      }
      setArranging(true);
      try {
        const res = await arrangeFn({
          data: { description: (description + lyricsNote).slice(0, 4000), ensemble: r.ensemble, level: r.level, key: r.key, style: r.style, rights: !!r.rights, lang },
        });
        await apply(res, { id: newId(), ensemble: r.ensemble, level: r.level }, true);
      } catch (err) {
        failed(err);
      } finally {
        setArranging(false);
      }
    },
    [apply, demo],
  );

  const revise = useCallback(
    async (message: string) => {
      const v = message.trim();
      if (!v) return;
      const prior = history();
      setMsgs((m) => [...m, { from: "user", text: v }]);
      if (getDemo()) { setTimeout(() => say(tr("demo.revise")), 400); return; }
      if (await needSignIn()) return;
      setRevising(true);
      try {
        const res = await reviseFn({ data: { abc: score.abc.slice(0, 20000), message: v.slice(0, 4000), history: prior, level: current.current?.level, ticket: current.current ? loadTickets()[current.current.id]?.ticket : undefined, scoreId: current.current?.id, kind: "chat", lang: getLang() } });
        await apply(res, current.current ?? { id: newId(), ensemble: "Piano 4 hands", level: "Easy" }, false, v.slice(0, 60), score.abc);
      } catch {
        say(tr("msg.fail"));
      } finally {
        setRevising(false);
      }
    },
    [apply, score.abc],
  );

  // each saved score keeps its versions on this device, so Undo still works after a reload or reopening it
  useEffect(() => {
    if (currentId) saveHistory(currentId, drafts, draft);
  }, [currentId, drafts, draft]);

  /** Show a saved score again. */
  const open = useCallback(async (saved: SavedScore) => {
    current.current = { id: saved.id, ensemble: saved.ensemble, level: saved.level };
    { const k = loadTickets()[saved.id]; setLeft(k && k.limit < 1000 ? { n: k.left, limit: k.limit } : undefined); }
    setCurrentId(saved.id);
    const abc = beamAbc(saved.abc);
    const opened: Score = { title: saved.title, key: saved.key, meter: saved.meter, bars: saved.bars, abc, notes: saved.notes };
    setScore(opened);
    const c = (await checkAbc(abc, saved.level).catch(() => null))?.checks ?? [];
    setChecks(c);
    const kept = loadHistory(saved.id);
    const match = kept?.drafts.find((d) => d.n === kept.draft && beamAbc(d.score.abc) === abc);
    if (kept && match) {
      setDrafts(kept.drafts);
      setDraft(kept.draft);
    } else {
      remember(opened, c, "", true);
    }
    say(tr("msg.opened", { title: saved.title }));
  }, []);

  /** Move the whole score up or down by semitones (done in the browser, no AI needed). */
  const transpose = useCallback(
    async (semitones: number, label: string) => {
      try {
        const abc = beamAbc(await transposeAbc(score.abc, semitones));
        const result = await checkAbc(abc, current.current?.level);
        if (result.checks[0]?.label === "Score didn't parse") throw new Error("unreadable");
        const next: Score = { ...score, abc, key: abcKeyName(abc) ?? score.key, notes: score.notes };
        setScore(next);
        setChecks(result.checks);
        remember(next, result.checks, label, false);
        if (current.current) saveScore({ ...next, ...current.current, createdAt: Date.now() });
        say(tr("msg.transposed", { step: label.toLowerCase(), key: next.key }) + (result.problems.length ? tr("msg.transposedRange") : ""));
      } catch {
        say(tr("msg.transposeFail"));
      }
    },
    [score],
  );

  /** Go back to an earlier draft: it becomes the score on screen (and is saved again). */
  const restore = useCallback((n: number) => {
    const d = drafts.find((x) => x.n === n);
    if (!d) return;
    setScore(d.score);
    setChecks(d.checks);
    setDraft(n);
    if (current.current) saveScore({ ...d.score, ...current.current, createdAt: Date.now() });
    say(tr("msg.restored", { n }));
  }, [drafts]);

  /** Undo / redo step through the versions in order: the one before or after the version on screen. */
  const at = drafts.findIndex((d) => d.n === draft);
  const undo = useCallback(() => { const d = drafts[at - 1]; if (d) restore(d.n); }, [drafts, at, restore]);
  const redo = useCallback(() => { const d = drafts[at + 1]; if (d) restore(d.n); }, [drafts, at, restore]);
  const canUndo = at > 0 && !arranging && !revising;
  const canRedo = at >= 0 && at < drafts.length - 1 && !arranging && !revising;

  /** Show a ready-made example (not saved, not counted), e.g. from the empty Recent list. */
  const preview = useCallback(async (abc: string) => {
    const fixed = beamAbc(abc);
    const result = await checkAbc(fixed);
    const title = /^T:(.*)$/m.exec(fixed)?.[1]?.trim() || "Example";
    const meter = /^M:(.*)$/m.exec(fixed)?.[1]?.trim() ?? "4/4";
    const bars = (fixed.match(/^\[V:[^\]]+\][^\n]*/m)?.[0].match(/\|/g)?.length ?? 8);
    current.current = null;
    setCurrentId(null);
    setLeft(undefined);
    const next: Score = { title, key: abcKeyName(fixed) ?? "", meter, bars, abc: fixed, notes: [], example: true };
    setScore(next);
    setChecks(result.checks);
    remember(next, result.checks, "", true);
  }, []);

  return { score, checks, msgs, draft, drafts, arranging, revising, busy: arranging || revising, currentId, arrange, revise, open, transpose, restore, undo, redo, canUndo, canRedo, preview, left, meta: current.current ? { ensemble: current.current.ensemble, level: current.current.level } : undefined };
}

// ---- demo helpers ----

const PCS: Record<string, number> = { C: 0, "C#": 1, Db: 1, D: 2, "D#": 3, Eb: 3, E: 4, F: 5, "F#": 6, Gb: 6, G: 7, "G#": 8, Ab: 8, A: 9, "A#": 10, Bb: 10, B: 11 };
const FIFTHS: Record<number, number> = { 0: 0, 7: 1, 2: 2, 9: 3, 4: 4, 11: 5, 6: 6, 1: -5, 5: -1, 10: -2, 3: -3, 8: -4 };
const LEN: Record<string, number> = { eighth: 0.5, quarter: 1, "dotted quarter": 1.5, half: 2, "dotted half": 3, whole: 4 };

/** The analyser's "G4 (quarter), A4 (half), …" text → a one-staff ABC melody. */
function melodyToAbc(m: StoredMelody): string {
  const events: ImportedNote[] = [];
  let t = 0;
  for (const part of m.text.split(/,\s*/)) {
    const x = /^([A-G][#b]?)(-?\d)\s*\(([^)]+)\)/.exec(part.trim());
    if (!x) continue;
    const midi = 12 * (Number(x[2]) + 1) + (PCS[x[1]!] ?? 0);
    const words = x[3]!;
    const d = LEN[words] ?? (Number(/^(\d+)/.exec(words)?.[1] ?? "2") / 2);
    events.push({ t, d, p: [midi] });
    t += d;
  }
  const km = /^([A-G][#b]?)\s+(major|minor)/i.exec(m.key);
  const pc = km ? PCS[km[1]!] ?? 0 : 0;
  const fifths = FIFTHS[km && /minor/i.test(km[2]!) ? (pc + 3) % 12 : pc] ?? 0;
  return toAbc({ title: "Your melody", fifths, num: 4, den: 4, tempo: m.bpm, parts: [{ name: "Melody", events }] });
}
