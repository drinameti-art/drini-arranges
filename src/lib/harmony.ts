// Voice-leading checks on a simple, library-free representation of a score.
// Times are in whole notes (1 = one 4/4 bar), pitches are MIDI numbers.

export type NoteEvent = { t: number; dur: number; midis: number[] };
export type VoiceLine = { name: string; events: NoteEvent[] };
export type Issue = { kind: "parallel" | "crossing" | "spacing" | "stretch" | "contrary" | "hidden" | "overlap" | "melodic" | "doubling" | "clash"; bar: number; text: string };

const NAMES = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
export const noteName = (m: number) => `${NAMES[((m % 12) + 12) % 12]}${Math.floor(m / 12) - 1}`;

const PIANO = /primo|secondo|piano|right hand|left hand|\brh\b|\blh\b/i;
const CHOIR = /soprano|alto|tenor|bass(?!oon)|baritone/i;
const LINE_INSTR = /soprano|alto|tenor|bass|baritone|violin|viola|cello|trumpet|horn|trombone|tuba|euphonium|clarinet|flute|oboe|bassoon|sax|recorder/i;

/** Four separate single-line parts (a choir, a quartet): the strict four-part rules apply. */
export function isFourPart(names: string[]): boolean {
  const parts = names.filter((n) => !PIANO.test(n) && !/drum|perc/i.test(n));
  return parts.length === 4 && parts.every((n) => LINE_INSTR.test(n));
}

/** Pitch sounding in a line at time t (top or bottom note of a chord), or null for a rest. */
function at(line: VoiceLine, t: number, pick: "top" | "bottom"): number | null {
  for (const e of line.events) {
    if (t >= e.t - 1e-9 && t < e.t + e.dur - 1e-9) {
      if (!e.midis.length) return null;
      return pick === "top" ? Math.max(...e.midis) : Math.min(...e.midis);
    }
  }
  return null;
}

function onsets(lines: VoiceLine[]) {
  const set = new Set<number>();
  for (const l of lines) for (const e of l.events) set.add(Math.round(e.t * 1e6) / 1e6);
  return [...set].sort((a, b) => a - b);
}

/**
 * Checks parallel 5ths/8ves (every pair of lines), voice crossing and wide spacing
 * (choirs and strings), and hand stretches over an octave (piano parts).
 * Lines must be ordered top to bottom as they appear in the score.
 */
export function checkVoiceLeading(lines: VoiceLine[], barLength: number, opts: { tonicPc?: number; clashes?: boolean } = {}): Issue[] {
  const issues: Issue[] = [];
  const barOf = (t: number) => Math.floor(t / barLength + 1e-9) + 1;
  const used = lines.filter((l) => l.events.some((e) => e.midis.length));
  if (used.length < 1) return issues;
  const lowest = used.length - 1;
  // Upper lines follow their top note; the lowest line follows its bass note.
  const pickFor = (i: number) => (i === lowest && used.length > 1 ? "bottom" : "top") as "top" | "bottom";
  const times = onsets(used);

  // Parallel perfect fifths and octaves/unisons.
  // Calibrated on real arrangements: doubling a line in octaves or unisons for a stretch
  // (cello + bass, violin 1 + viola, flute + piano) is deliberate, and inner parts in a
  // rich texture may move in fifths. So outside strict four-part choir writing, only the
  // outer voices are checked, and octaves count only as a single isolated parallel move.
  const fourPart = isFourPart(used.map((l) => l.name));
  const strict = (used.length >= 3 && used.every((l) => CHOIR.test(l.name))) || fourPart;
  const pairs: [number, number][] = [];
  if (strict) { for (let a = 0; a < used.length; a++) for (let b = a + 1; b < used.length; b++) pairs.push([a, b]); }
  else if (used.length >= 2) pairs.push([0, lowest]);
  for (const [a, b] of pairs) {
    const A = used[a]!, B = used[b]!;
    // sample both lines at every onset, dropping points where nothing changes
    const pts: { t: number; x: number; y: number }[] = [];
    for (const t of times) {
      const x = at(A, t, pickFor(a));
      const y = at(B, t, pickFor(b));
      if (x === null || y === null) { pts.push({ t, x: NaN, y: NaN }); continue; }
      const last = pts[pts.length - 1];
      if (last && last.x === x && last.y === y) continue;
      pts.push({ t, x, y });
    }
    const isOct = (p?: { x: number; y: number }) => !!p && !Number.isNaN(p.x) && Math.abs(p.x - p.y) % 12 === 0;
    for (let k = 1; k < pts.length; k++) {
      const p = pts[k - 1]!, q = pts[k]!;
      if (Number.isNaN(p.x) || Number.isNaN(q.x)) continue;
      const dx = q.x - p.x, dy = q.y - p.y;
      if (dx === 0 || dy === 0 || Math.sign(dx) !== Math.sign(dy)) continue;
      const i1 = Math.abs(p.x - p.y), i2 = Math.abs(q.x - q.y);
      if (i1 % 12 !== i2 % 12) continue;
      if (i1 % 12 === 7) {
        issues.push({ kind: "parallel", bar: barOf(q.t), text: `Parallel fifths between ${A.name} and ${B.name} in bar ${barOf(q.t)} (${noteName(p.x)}–${noteName(p.y)} to ${noteName(q.x)}–${noteName(q.y)})` });
      } else if (i1 % 12 === 0) {
        // a doubled line keeps going in octaves; flag only a lone parallel move
        if (!strict && (isOct(pts[k - 2]) || isOct(pts[k + 1]))) continue;
        const kind = i1 === 0 && i2 === 0 ? "unisons" : "octaves";
        issues.push({ kind: "parallel", bar: barOf(q.t), text: `Parallel ${kind} between ${A.name} and ${B.name} in bar ${barOf(q.t)} (${noteName(p.x)}–${noteName(p.y)} to ${noteName(q.x)}–${noteName(q.y)})` });
      }
    }
  }

  // Crossing and spacing: only for ensembles of separate single-line parts (no piano).
  const lineParts = used.filter((l) => !PIANO.test(l.name));
  if (lineParts.length >= 3) {
    for (let i = 0; i + 1 < lineParts.length; i++) {
      const up = lineParts[i]!, lo = lineParts[i + 1]!;
      const isBassPair = i + 1 === lineParts.length - 1;
      let crossed = false, spaced = false;
      for (const t of times) {
        const x = at(up, t, "bottom");
        const y = at(lo, t, "top");
        if (x === null || y === null) continue;
        if (!crossed && x < y) {
          crossed = true;
          issues.push({ kind: "crossing", bar: barOf(t), text: `${up.name} crosses below ${lo.name} in bar ${barOf(t)} (${noteName(x)} under ${noteName(y)})` });
        }
        if (!spaced && !isBassPair && x - y > 12) {
          spaced = true;
          issues.push({ kind: "spacing", bar: barOf(t), text: `More than an octave between ${up.name} and ${lo.name} in bar ${barOf(t)}` });
        }
      }
    }
  }

  if (opts.clashes) issues.push(...clashIssues(used, barOf));
  if (fourPart) issues.push(...fourPartIssues(used.filter((l) => !PIANO.test(l.name)), times, barOf, opts.tonicPc));

  // Piano: flag chords in one hand wider than an octave (a stretch for most students).
  for (const l of used) {
    if (!PIANO.test(l.name)) continue;
    const wide = l.events.find((e) => e.midis.length > 1 && Math.max(...e.midis) - Math.min(...e.midis) > 12);
    if (wide) {
      issues.push({
        kind: "stretch",
        bar: barOf(wide.t),
        text: `${l.name} has a chord wider than an octave in bar ${barOf(wide.t)} (${noteName(Math.min(...wide.midis))} to ${noteName(Math.max(...wide.midis))})`,
      });
    }
  }

  return issues;
}

/**
 * The strict four-part rules on top of parallels, crossing and spacing: perfect intervals by contrary
 * motion, hidden fifths and octaves between the outer voices, voice overlap, tenor–bass wider than a
 * twelfth, awkward melodic leaps and a doubled leading tone. Lines are ordered soprano to bass.
 */
function fourPartIssues(parts: VoiceLine[], times: number[], barOf: (t: number) => number, tonicPc?: number): Issue[] {
  const out: Issue[] = [];
  const seen = new Map<string, number>();
  const add = (kind: Issue["kind"], t: number, text: string) => {
    const n = seen.get(kind) ?? 0;
    if (n >= 2) return;
    seen.set(kind, n + 1);
    out.push({ kind, bar: barOf(t), text });
  };
  const [S, , , B] = parts as [VoiceLine, VoiceLine, VoiceLine, VoiceLine];
  // chords at each onset where something changes
  const snaps: { t: number; p: (number | null)[] }[] = [];
  for (const t of times) {
    const p = parts.map((l) => at(l, t, "top"));
    const last = snaps[snaps.length - 1];
    if (last && last.p.every((x, i) => x === p[i])) continue;
    snaps.push({ t, p });
  }
  for (let k = 1; k < snaps.length; k++) {
    const a = snaps[k - 1]!.p, b = snaps[k]!.p, t = snaps[k]!.t;
    // perfect intervals by contrary motion (any pair)
    for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) {
      const x1 = a[i], y1 = a[j], x2 = b[i], y2 = b[j];
      if (x1 == null || y1 == null || x2 == null || y2 == null) continue;
      const dx = x2 - x1, dy = y2 - y1;
      if (!dx || !dy || Math.sign(dx) === Math.sign(dy)) continue;
      const i1 = x1 - y1, i2 = x2 - y2;
      if (i1 % 12 === i2 % 12 && (i1 % 12 === 7 || i1 % 12 === 0) && i1 !== i2)
        add("contrary", t, `${i1 % 12 === 7 ? "Fifths" : "Octaves"} by contrary motion between ${parts[i]!.name} and ${parts[j]!.name} in bar ${barOf(t)}`);
    }
    // hidden fifths/octaves between soprano and bass when the soprano leaps
    const s1 = a[0], s2 = b[0], b1 = a[3], b2 = b[3];
    if (s1 != null && s2 != null && b1 != null && b2 != null) {
      const ds = s2 - s1, db = b2 - b1;
      const ic2 = (s2 - b2) % 12, ic1 = (s1 - b1) % 12;
      if (ds && db && Math.sign(ds) === Math.sign(db) && (ic2 === 0 || ic2 === 7) && ic1 !== ic2 && Math.abs(ds) > 2)
        add("hidden", t, `Hidden ${ic2 === 0 ? "octave" : "fifth"} between ${S.name} and ${B.name} in bar ${barOf(t)} (both move the same way and the soprano leaps into it)`);
    }
    // overlap: a voice passes the previous note of its neighbour
    for (let i = 0; i < 3; i++) {
      const up1 = a[i], lo1 = a[i + 1], up2 = b[i], lo2 = b[i + 1];
      if (up1 == null || lo1 == null || up2 == null || lo2 == null) continue;
      if ((lo2 > up1 && lo2 !== lo1) || (up2 < lo1 && up2 !== up1))
        add("overlap", t, `${parts[i + 1]!.name} and ${parts[i]!.name} overlap in bar ${barOf(t)} (one moves past the other's previous note)`);
    }
  }
  for (const { t, p } of snaps) {
    const ten = p[2], bas = p[3];
    if (ten != null && bas != null && ten - bas > 19) add("spacing", t, `More than a twelfth between ${parts[2]!.name} and ${parts[3]!.name} in bar ${barOf(t)}`);
    if (tonicPc !== undefined && p.every((x) => x != null)) {
      const lt = (tonicPc + 11) % 12;
      if (p.filter((x) => (((x as number) % 12) + 12) % 12 === lt).length >= 2) add("doubling", t, `Doubled leading tone in bar ${barOf(t)}`);
    }
  }
  // melodic leaps inside each part
  for (const l of parts) {
    const ev = l.events.filter((e) => e.midis.length);
    for (let k = 1; k < ev.length; k++) {
      const x = Math.max(...ev[k - 1]!.midis), y = Math.max(...ev[k]!.midis);
      const leap = Math.abs(y - x);
      if (leap === 6) add("melodic", ev[k]!.t, `${l.name} leaps a tritone in bar ${barOf(ev[k]!.t)}`);
      else if (leap === 10 || leap === 11) add("melodic", ev[k]!.t, `${l.name} leaps a seventh in bar ${barOf(ev[k]!.t)}`);
      else if (leap > 12) add("melodic", ev[k]!.t, `${l.name} leaps more than an octave in bar ${barOf(ev[k]!.t)}`);
    }
  }
  return out;
}

/**
 * Half-step clashes: two different instruments a semitone apart (or a semitone plus octaves) for an
 * eighth note or longer. Two piano staves are one instrument and are not compared; short passing
 * notes (shorter than an eighth) are ignored.
 */
function clashIssues(lines: VoiceLine[], barOf: (t: number) => number): Issue[] {
  const out: Issue[] = [];
  const EIGHTH = 0.125 - 1e-9;
  for (let i = 0; i < lines.length; i++) for (let j = i + 1; j < lines.length; j++) {
    const A = lines[i]!, B = lines[j]!;
    if (PIANO.test(A.name) && PIANO.test(B.name)) continue;
    let found = false;
    for (const a of A.events) {
      if (found || a.dur < EIGHTH || !a.midis.length) continue;
      for (const b of B.events) {
        if (b.t >= a.t + a.dur) break;
        if (b.dur < EIGHTH || !b.midis.length || Math.min(a.t + a.dur, b.t + b.dur) - Math.max(a.t, b.t) < EIGHTH) continue;
        if (a.midis.some((x) => b.midis.some((y) => Math.abs(x - y) % 12 === 1))) {
          const t = Math.max(a.t, b.t);
          out.push({ kind: "clash", bar: barOf(t), text: `Half-step clash between ${A.name} and ${B.name} in bar ${barOf(t)}` });
          found = true;
          break;
        }
      }
    }
    if (out.length >= 3) break;
  }
  return out;
}

// --- converting abcjs pitches to MIDI ---------------------------------------

const STEP = [0, 2, 4, 5, 7, 9, 11];
const ACC: Record<string, number> = { sharp: 1, flat: -1, natural: 0, dblsharp: 2, dblflat: -2 };

/** MIDI number from an abcjs diatonic pitch (C4 = 0) and a semitone alteration. */
export function diatonicToMidi(pitch: number, alter: number) {
  const octave = Math.floor(pitch / 7);
  const letter = ((pitch % 7) + 7) % 7;
  return 60 + 12 * octave + STEP[letter]! + alter;
}

/**
 * Tracks key signature and bar-local accidentals for one voice.
 * keyAcc maps letter index (0 = C … 6 = B) to its key-signature alteration.
 */
export function makeSpeller(keyAcc: Record<number, number>) {
  let bar: Record<number, number> = {};
  return {
    newBar() { bar = {}; },
    midi(pitch: number, accidental?: string) {
      const letter = ((pitch % 7) + 7) % 7;
      if (accidental && accidental in ACC) bar[pitch] = ACC[accidental]!;
      const alter = bar[pitch] ?? keyAcc[letter] ?? 0;
      return diatonicToMidi(pitch, alter);
    },
  };
}

export function keyAccidentals(list: { acc?: string; note?: string }[] | undefined): Record<number, number> {
  const out: Record<number, number> = {};
  for (const k of list ?? []) {
    const letter = "cdefgab".indexOf((k.note ?? "").charAt(0).toLowerCase());
    if (letter >= 0 && k.acc && k.acc in ACC) out[letter] = ACC[k.acc]!;
  }
  return out;
}
