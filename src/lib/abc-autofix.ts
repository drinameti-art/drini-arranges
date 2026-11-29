// Fixes the simple, mechanical mistakes in an AI score in code, so Drini does not have to be asked
// again (which doubles the waiting time and the cost). What it does, from abcjs's parse and the
// character positions it reports:
//  - pads a bar that is too short with a rest (not the first or last bar, which may be a pickup)
//  - pads a voice that has fewer bars than the others with whole-bar rests before its final barline
//  - moves a whole part up or down an octave when that brings it back onto its staff
//  - adds a starting dynamic to parts without one, and a fermata on the final note when it is missing
// Anything musical (wrong harmony, parallels, a bar that is too long) is left for Drini.

type Fix = { at: number; del?: number; text: string };

const STAFF: Record<string, [number, number]> = { treble: [0, 13], bass: [-12, 1], alto: [-6, 7], tenor: [-8, 5] };

function voiceNames(abc: string): string[] {
  const defs = new Map<string, string>();
  for (const m of abc.matchAll(/^V:\s*(\S+)([^\n]*)$/gm)) {
    const id = m[1] ?? "";
    const name = /name="([^"]+)"/.exec(m[2] ?? "")?.[1] ?? id;
    if (!defs.has(id)) defs.set(id, name);
  }
  const score = /^%%(?:score|staves)\s+(.+)$/m.exec(abc)?.[1];
  const order = score ? score.replace(/[{}()[\]|]/g, " ").split(/\s+/).filter(Boolean) : [...defs.keys()];
  return order.map((id) => defs.get(id) ?? id);
}

/** A rest of `q` quarter notes written in units of the tune's L: value (e.g. "z2", "z3/2"). */
function restText(q: number, unitQ: number): string {
  const n = q / unitQ;
  for (const d of [1, 2, 4, 8, 16]) {
    const num = Math.round(n * d);
    if (Math.abs(num / d - n) < 1e-6) {
      if (d === 1) return num === 1 ? "z" : `z${num}`;
      return `z${num}/${d}`;
    }
  }
  return `z${Math.max(1, Math.round(n))}`;
}

/** Moves every note in a stretch of ABC up (+1) or down (-1) an octave, skipping quotes, decorations and fields. */
export function shiftOctave(text: string, dir: 1 | -1): string {
  let out = "";
  let i = 0;
  while (i < text.length) {
    const ch = text[i]!;
    if (ch === '"') { const j = text.indexOf('"', i + 1); const end = j < 0 ? text.length : j + 1; out += text.slice(i, end); i = end; continue; }
    if (ch === "!") { const j = text.indexOf("!", i + 1); const end = j < 0 ? text.length : j + 1; out += text.slice(i, end); i = end; continue; }
    if (ch === "[" && /^\[[A-Za-z]:/.test(text.slice(i, i + 3))) { const j = text.indexOf("]", i); const end = j < 0 ? text.length : j + 1; out += text.slice(i, end); i = end; continue; }
    if (ch === "%") { const j = text.indexOf("\n", i); const end = j < 0 ? text.length : j; out += text.slice(i, end); i = end; continue; }
    if (/[A-Ga-g]/.test(ch)) {
      let j = i + 1;
      let marks = "";
      while (j < text.length && /[,']/.test(text[j]!)) { marks += text[j]; j++; }
      const upper = ch === ch.toUpperCase();
      // octave index: C, = -1 ... C = 0, c = 1, c' = 2
      let oct = (upper ? 0 : 1) + (marks.match(/'/g)?.length ?? 0) - (marks.match(/,/g)?.length ?? 0);
      oct += dir;
      const letter = oct >= 1 ? ch.toLowerCase() : ch.toUpperCase();
      const m = oct >= 1 ? "'".repeat(oct - 1) : ",".repeat(-oct);
      out += letter + m;
      i = j;
      continue;
    }
    out += ch;
    i++;
  }
  return out;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function autoFixWith(abcjs: any, abc: string): { abc: string; fixes: string[] } {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let tune: any;
  try { tune = abcjs.parseOnly(abc)?.[0]; } catch { return { abc, fixes: [] }; }
  if (!tune?.lines?.some((l: { staff?: unknown }) => l.staff)) return { abc, fixes: [] };
  const mf = tune.getMeterFraction?.() ?? { num: 4, den: 4 };
  const barQ = (mf.num * 4) / mf.den;
  const L = /^L:\s*(\d+)\s*\/\s*(\d+)/m.exec(abc);
  const unitQ = L ? (4 * Number(L[1])) / Number(L[2]) : 0.5;
  const names = voiceNames(abc);

  type Bar = { q: number; endChar: number; endType: string };
  type Voice = { clef: string; perc: boolean; bars: Bar[]; acc: number; notes: { start: number; end: number; pitches: number[]; decos: string[]; rest: boolean }[] };
  const voices: Voice[] = [];
  for (const line of tune.lines) {
    if (!line.staff) continue;
    let idx = 0;
    for (const st of line.staff) {
      for (const voice of st.voices ?? []) {
        const v = (voices[idx] ??= { clef: String(st.clef?.type ?? "treble"), perc: st.clef?.type === "perc", bars: [], acc: 0, notes: [] });
        let mult = 1;
        for (const el of voice) {
          if (el.el_type === "note" && el.duration) {
            if (el.startTriplet) mult = el.tripletMultiplier ?? 1;
            v.acc += el.duration * 4 * mult;
            if (el.endTriplet) mult = 1;
            v.notes.push({ start: el.startChar, end: el.endChar, pitches: (el.pitches ?? []).map((p: { pitch: number }) => p.pitch), decos: el.decoration ?? [], rest: !!el.rest });
          } else if (el.el_type === "bar") {
            if (v.acc > 0) { v.bars.push({ q: v.acc, endChar: el.startChar, endType: el.type ?? "bar_thin" }); v.acc = 0; }
          }
        }
        idx++;
      }
    }
  }
  const fixes: Fix[] = [];
  const said: string[] = [];
  // abcjs counts the spaces before a note as part of it; insert after them
  const noteAt = (start: number) => start + (/^\s*/.exec(abc.slice(start, start + 40))?.[0].length ?? 0);

  // 1. short bars → rest at the end of the bar (never the first or last bar: pickups and endings)
  voices.forEach((v, vi) => {
    let padded = 0;
    v.bars.forEach((b, bi) => {
      if (bi === 0 || bi === v.bars.length - 1) return;
      const missing = barQ - b.q;
      if (missing > 1e-6 && missing < barQ) { fixes.push({ at: b.endChar, text: ` ${restText(missing, unitQ)} ` }); padded++; }
    });
    if (padded) said.push(`${names[vi] ?? `Voice ${vi + 1}`}: filled ${padded} short bar${padded > 1 ? "s" : ""} with rests`);
  });

  // 2. voices with fewer bars → whole-bar rests before the final barline
  const most = Math.max(...voices.map((v) => v.bars.length));
  const padded = new Set<number>();
  voices.forEach((v, vi) => {
    const missing = most - v.bars.length;
    const last = v.bars[v.bars.length - 1];
    if (missing > 0 && missing <= 8 && last) {
      padded.add(vi);
      const lastNote = [...v.notes].reverse().find((n) => !n.rest);
      const ferm = lastNote && !lastNote.decos.includes("fermata") ? "!fermata!" : "";
      fixes.push({ at: last.endChar, text: ` |${` ${restText(barQ, unitQ)} |`.repeat(missing - 1)} ${ferm}${restText(barQ, unitQ)} ` });
      said.push(`${names[vi] ?? `Voice ${vi + 1}`}: added ${missing} bar${missing > 1 ? "s" : ""} of rest so all parts line up`);
    }
  });

  // 3. a whole part an octave off its staff → move it
  voices.forEach((v, vi) => {
    const base = STAFF[v.clef.replace(/[+-]8$/, "")];
    if (!base || v.perc) return;
    const wide = /piano|pian|\b(rh|lh)\b|keys|harp/i.test(names[vi] ?? "") ? 2 : 0;
    const [lo, hi] = [base[0] - wide, base[1] + wide];
    const ps = v.notes.flatMap((n) => n.pitches);
    if (!ps.length) return;
    const out = (shift: number) => ps.filter((p) => p + shift < lo || p + shift > hi).length;
    const now = out(0);
    if (!now) return;
    // try one or two octaves either way; keep the smallest move that clears most of the trouble
    const tries = [7, -7, 14, -14].map((sh) => ({ sh, n: out(sh) }));
    const ok = tries.filter((t) => t.n <= now / 4).sort((a, b) => Math.abs(a.sh) - Math.abs(b.sh) || a.n - b.n);
    const best = ok[0];
    if (best) {
      const dir: 1 | -1 = best.sh > 0 ? 1 : -1;
      const times = Math.abs(best.sh) / 7;
      for (const n of v.notes) {
        if (n.rest || !n.pitches.length) continue;
        const at = noteAt(n.start);
        let t = abc.slice(at, n.end);
        for (let k = 0; k < times; k++) t = shiftOctave(t, dir);
        fixes.push({ at, del: n.end - at, text: t });
      }
      said.push(`${names[vi] ?? `Voice ${vi + 1}`}: moved ${dir > 0 ? "up" : "down"} ${times === 2 ? "two octaves" : "an octave"} to stay on the staff`);
    }
  });

  // 4. starting dynamic and final fermata
  const DYN = /^(p{1,4}|mp|mf|f{1,4}|sfz?|fp|sfp)$/;
  // a piano left hand shares the right hand's dynamics (they print between the staves)
  const isLH = (i: number) => voices.length > 1 && /\b(lh|left)\b/i.test(names[i] ?? "");
  voices.forEach((v, vi) => {
    const first = v.notes.find((n) => !n.rest);
    const hasDyn = v.notes.slice(0, first ? v.notes.indexOf(first) + 1 : 6).some((n) => n.decos.some((d) => /^(p{1,4}|mp|mf|f{1,4}|sfz?|fp|sfp)$/.test(d)));
    if (first && !hasDyn && !isLH(vi)) fixes.push({ at: noteAt(first.start), text: v.perc ? "!mp!" : "!mf!" });
    const lastNote = [...v.notes].reverse().find((n) => !n.rest);
    if (lastNote && !padded.has(vi) && !lastNote.decos.includes("fermata")) fixes.push({ at: noteAt(lastNote.start), text: "!fermata!" });
  });
  if (voices.some((v) => { const l = [...v.notes].reverse().find((n) => !n.rest); return l && !l.decos.includes("fermata"); })) said.push("added the final fermata");
  if (voices.some((v, i) => !isLH(i) && !v.notes.slice(0, 6).some((n) => n.decos.some((d) => DYN.test(d))))) said.push("added starting dynamics");

  // the feel is marked once, in the tempo (Q:"Swing" 1/4=132); drop a second "Swing" annotation
  if (/^Q:[^\n]*swing/im.test(abc)) {
    for (const m of abc.matchAll(/"\^\s*swing\s*"/gi)) fixes.push({ at: m.index ?? 0, del: m[0].length, text: "" });
    if (/"\^\s*swing\s*"/i.test(abc)) said.push("removed the second Swing marking");
  }

  if (!fixes.length) return { abc, fixes: [] };
  // apply from the end so earlier positions stay valid; an octave move replaces its note, inserts at the same spot go before it
  fixes.sort((a, b) => b.at - a.at || (b.del ?? 0) - (a.del ?? 0));
  let out = abc;
  for (const f of fixes) out = out.slice(0, f.at) + f.text + out.slice(f.at + (f.del ?? 0));
  return { abc: out, fixes: said };
}

export async function autoFix(abc: string): Promise<{ abc: string; fixes: string[] }> {
  const mod = await import("abcjs");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const abcjs = (mod as any).default ?? mod;
  return autoFixWith(abcjs, abc);
}

