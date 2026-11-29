// Targeted revisions: when the user asks to change only some parts, Drini may send back just those
// voices. This merges them into the current score, keeping every other part exactly as it was, so a
// small edit is faster, cheaper and can't accidentally change parts nobody asked about.
import { withDrumMap } from "./abc-parts";

type Body = { header: string[]; lines: { voice: string | null; text: string }[] };

const INLINE = /^\s*\[V:\s*([^\]\s]+)[^\]]*\]/;
const DEF = /^V:\s*(\S+)/;

function split(abc: string): Body {
  const all = abc.replace(/\r\n?/g, "\n").split("\n");
  const kIdx = all.findIndex((l) => /^K:/.test(l));
  const header = kIdx >= 0 ? all.slice(0, kIdx + 1) : [];
  const rest = kIdx >= 0 ? all.slice(kIdx + 1) : all;
  const lines: Body["lines"] = [];
  let cur: string | null = null;
  for (const l of rest) {
    const inl = INLINE.exec(l);
    if (inl) { cur = inl[1]!; lines.push({ voice: cur, text: l }); continue; }
    const def = DEF.exec(l);
    if (def) {
      cur = def[1]!;
      // a definition line in the body: keep it attached to its voice
      lines.push({ voice: cur, text: l });
      continue;
    }
    lines.push({ voice: /^\s*$|^%|^[A-Za-z]:/.test(l) && !/^w:/i.test(l) ? null : cur, text: l });
  }
  return { header, lines };
}

/** Voice ids defined or used in a score. */
export function voiceIds(abc: string): string[] {
  const ids = new Set<string>();
  for (const m of abc.matchAll(/^V:\s*(\S+)/gm)) ids.add(m[1]!);
  for (const m of abc.matchAll(/^\s*\[V:\s*([^\]\s]+)/gm)) ids.add(m[1]!);
  return [...ids];
}

/** True when `abc` is a complete score (header with X: and K:, and every voice of the old score). */
export function isFullScore(abc: string, oldAbc: string): boolean {
  if (!/^X:/m.test(abc) || !/^K:/m.test(abc)) return false;
  const have = new Set(voiceIds(abc));
  return voiceIds(oldAbc).every((id) => have.has(id));
}

/**
 * Puts the voices in `partial` into `oldAbc` in place of the same voices. Returns null when the
 * partial result can't be merged safely (no voices, or a voice the score doesn't have).
 */
export function mergeVoices(oldAbc: string, partial: string): string | null {
  const old = split(oldAbc);
  const part = split(partial.includes("K:") ? partial : `K:C\n${partial}`);
  const oldIds = new Set(voiceIds(oldAbc));
  const newVoices = new Map<string, string[]>();
  const newDefs = new Map<string, string>();
  for (const l of [...part.header, ...part.lines.map((x) => x.text)]) {
    const def = DEF.exec(l);
    if (def) newDefs.set(def[1]!, l);
  }
  for (const l of part.lines) {
    if (!l.voice || DEF.test(l.text) || !l.text.trim()) continue;
    const arr = newVoices.get(l.voice) ?? [];
    arr.push(l.text);
    newVoices.set(l.voice, arr);
  }
  if (!newVoices.size) return null;
  for (const id of newVoices.keys()) if (!oldIds.has(id)) return null;

  // a changed voice definition (name, clef) replaces the old one in the header
  const header = old.header.map((l) => {
    const def = DEF.exec(l);
    return def && newDefs.has(def[1]!) ? newDefs.get(def[1]!)! : l;
  });

  const out: string[] = [];
  const used = new Map<string, number>();
  const lastIdx = new Map<string, number>();
  old.lines.forEach((l, i) => { if (l.voice && newVoices.has(l.voice) && !DEF.test(l.text)) lastIdx.set(l.voice, i); });
  old.lines.forEach((l, i) => {
    const def = DEF.exec(l.text);
    if (def) { out.push(newDefs.get(def[1]!) ?? l.text); return; }
    if (!l.voice || !newVoices.has(l.voice)) { out.push(l.text); return; }
    const repl = newVoices.get(l.voice)!;
    const k = used.get(l.voice) ?? 0;
    if (k < repl.length) out.push(repl[k]!);
    used.set(l.voice, k + 1);
    // more new lines than old: the extra ones follow this voice's last old line
    if (lastIdx.get(l.voice) === i && k + 1 < repl.length) out.push(...repl.slice(k + 1));
  });
  return withDrumMap([...header, ...out].join("\n"));
}

/** The score to use after a revision: the full result, or the partial result merged into the old score. */
export function resolveRevision(oldAbc: string, result: string): { abc: string; partial: boolean } {
  if (!oldAbc || isFullScore(result, oldAbc)) return { abc: result, partial: false };
  const merged = mergeVoices(oldAbc, result);
  return merged ? { abc: merged, partial: true } : { abc: result, partial: false };
}
