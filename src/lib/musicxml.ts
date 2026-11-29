// ABC → MusicXML (partwise 3.1) from abcjs's parsed tune, made for engraving in MuseScore, Sibelius,
// Finale or Dorico. It carries everything Drini writes: title, subtitle, composer and arranger credits,
// tempo, key/time/clef changes, piano and other braced staves as one part, transposing instruments at
// written pitch, drum kits as unpitched percussion, chords, rests, ties, slurs, tuplets, grace notes,
// beams, dynamics, hairpins, articulations, ornaments, fermatas, text above/below the staff, chord
// symbols, lyrics (all verses), repeats and 1st/2nd endings, and the copyright line.
import { keyAccidentals, makeSpeller } from "./harmony";
import { withDrumMap, writtenPitch } from "./abc-parts";
import { PROGRAMS } from "./abc-tools";

const LETTERS = "CDEFGAB";
const STEP_SEMIS = [0, 2, 4, 5, 7, 9, 11];
const DIV = 48; // divisions per quarter note (divisible by 2, 3, 4, 8, 16)

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// ---------- note values ----------
const TYPES: [number, string, number][] = [
  // [quarters, type, dots]
  [6, "whole", 1], [4, "whole", 0], [3, "half", 1], [2, "half", 0], [1.5, "quarter", 1], [1, "quarter", 0],
  [0.75, "eighth", 1], [0.5, "eighth", 0], [0.375, "16th", 1], [0.25, "16th", 0], [0.1875, "32nd", 1], [0.125, "32nd", 0], [0.0625, "64th", 0],
  [7, "whole", 2], [3.5, "half", 2], [1.75, "quarter", 2], [0.875, "eighth", 2],
];
function typeOf(q: number): { type: string; dots: number } {
  for (const [v, type, dots] of TYPES) if (Math.abs(v - q) < 1e-6) return { type, dots };
  let best = TYPES[5]!;
  for (const t of TYPES) if (Math.abs(t[0] - q) < Math.abs(best[0] - q)) best = t;
  return { type: best[1], dots: best[2] };
}

// ---------- marks ----------
const DYNAMICS = new Set(["pppp", "ppp", "pp", "p", "mp", "mf", "f", "ff", "fff", "ffff", "sf", "sfz", "sffz", "fp", "sfp", "rfz", "fz"]);
const ARTIC: Record<string, string> = {
  staccato: "staccato", staccatissimo: "staccatissimo", accent: "accent", emphasis: "accent", tenuto: "tenuto",
  marcato: "strong-accent", breath: "breath-mark",
};
const ORNAM: Record<string, string> = { trill: "trill-mark", mordent: "inverted-mordent", lowermordent: "mordent", uppermordent: "inverted-mordent", pralltriller: "inverted-mordent", turn: "turn", invertedturn: "inverted-turn" };
const TECH: Record<string, string> = { upbow: "up-bow", downbow: "down-bow", open: "open-string", snap: "snap-pizzicato", thumb: "thumb-position" };

const HARMONY_KIND: [RegExp, string][] = [
  [/^(maj7|M7|Δ7?|ma7|\^7?)$/, "major-seventh"], [/^(maj9|M9|Δ9|ma9)$/, "major-ninth"], [/^(maj13|M13)$/, "major-13th"],
  [/^(m7b5|-7b5|ø7?|min7b5)$/, "half-diminished"], [/^(dim7|°7|o7)$/, "diminished-seventh"], [/^(dim|°|o)$/, "diminished"],
  [/^(m\(?maj7\)?|mM7|-maj7|m\(M7\))$/, "major-minor"], [/^(m7|-7|min7|mi7)$/, "minor-seventh"], [/^(m9|-9|min9)$/, "minor-ninth"],
  [/^(m11|-11)$/, "minor-11th"], [/^(m6|-6|min6)$/, "minor-sixth"], [/^(m|-|min|mi)$/, "minor"],
  [/^(aug|\+|\+5|#5)$/, "augmented"], [/^(7#5|\+7|aug7)$/, "augmented-seventh"], [/^(7sus4?|7sus)$/, "suspended-fourth"],
  [/^(sus4?|sus)$/, "suspended-fourth"], [/^sus2$/, "suspended-second"], [/^(6|6\/9|69)$/, "major-sixth"],
  [/^7.*$/, "dominant"], [/^9.*$/, "dominant-ninth"], [/^11.*$/, "dominant-11th"], [/^13.*$/, "dominant-13th"],
  [/^(add9|2|5)$/, "major"], [/^$/, "major"],
];
function harmonyXml(name: string): string | null {
  const m = /^([A-G])([b#♭♯]?)([^/]*)(?:\/([A-G])([b#♭♯]?))?$/.exec(name.trim());
  if (!m) return null;
  const alt = (a: string | undefined) => (a === "b" || a === "♭" ? -1 : a === "#" || a === "♯" ? 1 : 0);
  const suffix = m[3] ?? "";
  const kind = HARMONY_KIND.find(([re]) => re.test(suffix))?.[1] ?? "other";
  const ra = alt(m[2]);
  let x = `<harmony print-frame="no"><root><root-step>${m[1]}</root-step>${ra ? `<root-alter>${ra}</root-alter>` : ""}</root><kind text="${esc(suffix)}">${kind}</kind>`;
  if (m[4]) { const ba = alt(m[5]); x += `<bass><bass-step>${m[4]}</bass-step>${ba ? `<bass-alter>${ba}</bass-alter>` : ""}</bass>`; }
  return x + "</harmony>";
}

// ---------- drums ----------
const GM_DRUMS: Record<string, number> = {
  "acoustic-bass-drum": 35, "bass-drum-1": 36, "side-stick": 37, "acoustic-snare": 38, "hand-clap": 39, "electric-snare": 40,
  "low-floor-tom": 41, "closed-hi-hat": 42, "high-floor-tom": 43, "pedal-hi-hat": 44, "low-tom": 45, "open-hi-hat": 46,
  "low-mid-tom": 47, "hi-mid-tom": 48, "crash-cymbal-1": 49, "high-tom": 50, "ride-cymbal-1": 51, "chinese-cymbal": 52,
  "ride-bell": 53, tambourine: 54, "splash-cymbal": 55, cowbell: 56, "crash-cymbal-2": 57, "ride-cymbal-2": 59,
};
const DRUM_LABEL: Record<number, string> = {
  35: "Acoustic Bass Drum", 36: "Bass Drum", 37: "Side Stick", 38: "Snare", 39: "Hand Clap", 40: "Electric Snare", 41: "Low Floor Tom",
  42: "Closed Hi-Hat", 43: "High Floor Tom", 44: "Pedal Hi-Hat", 45: "Low Tom", 46: "Open Hi-Hat", 47: "Low-Mid Tom", 48: "Hi-Mid Tom",
  49: "Crash Cymbal", 50: "High Tom", 51: "Ride Cymbal", 52: "Chinese Cymbal", 53: "Ride Bell", 54: "Tambourine", 55: "Splash Cymbal",
  56: "Cowbell", 57: "Crash Cymbal 2", 59: "Ride Cymbal 2",
};
function percMap(abc: string): Map<string, { midi: number; head?: string }> {
  const out = new Map<string, { midi: number; head?: string }>();
  for (const m of abc.matchAll(/^%%percmap[ \t]+(\S+)[ \t]+(\S+)(?:[ \t]+(\S+))?/gm)) {
    const midi = /^\d+$/.test(m[2]!) ? Number(m[2]) : GM_DRUMS[m[2]!];
    if (midi) out.set(m[1]!, { midi, ...(m[3] ? { head: m[3] } : {}) });
  }
  return out;
}
const ACC_PREFIX: Record<string, string> = { sharp: "^", flat: "_", natural: "=", dblsharp: "^^", dblflat: "__" };
function abcNoteName(pitch: number, accidental?: string): string {
  const letter = "CDEFGAB"[((pitch % 7) + 7) % 7]!;
  const oct = Math.floor(pitch / 7);
  const base = oct >= 1 ? letter.toLowerCase() + "'".repeat(oct - 1) : letter + ",".repeat(-oct);
  return (accidental ? ACC_PREFIX[accidental] ?? "" : "") + base;
}

// ---------- model ----------
type Pitch = { step: string; alter: number; octave: number; tieStart: boolean; tieStop: boolean; slurStart: number[]; slurStop: number[]; drum?: { midi: number; head?: string } };
type Ev =
  | { k: "note"; q: number; nominal: number; rest: boolean; pitches: Pitch[]; grace: Pitch[]; tuplet?: { start: boolean; stop: boolean; actual: number; normal: number };
      beam?: "begin" | "continue" | "end"; marks: string[]; lyrics: { text: string; syllabic: string; extend: boolean }[] }
  | { k: "dir"; xml: string }
  | { k: "harm"; xml: string }
  | { k: "attr"; fifths?: number; clef?: string; beats?: number; beatType?: number };
type Bar = { evs: Ev[]; left: string[]; right: string[] };
type Staff = { name: string; clef: string; fifths: number; bracket?: string; brace?: string; bars: Bar[]; perc: boolean };

function fifthsOf(accs: { acc?: string }[] | undefined): number {
  const real = (accs ?? []).filter((a) => a.acc === "sharp" || a.acc === "flat");
  return real.length ? (real[0]!.acc === "flat" ? -real.length : real.length) : 0;
}

/** Key signature of a transposing part: concert key plus the instrument's interval (in fifths). */
function writtenKey(fifths: number, shift: number): number {
  if (!shift) return fifths;
  const add = ({ 2: 2, 3: -3, 7: 1, 9: 3, 14: 2, 21: 3 } as Record<number, number>)[shift] ?? 0;
  let f = fifths + add;
  if (f > 7) f -= 12;
  if (f < -7) f += 12;
  return f;
}

function voiceNames(abc: string): string[] {
  const defs = new Map<string, string>();
  for (const m of abc.matchAll(/^V:\s*(\S+)([^\n]*)$/gm)) {
    const id = m[1] ?? "";
    const name = /(?:name|nm)="([^"]+)"/.exec(m[2] ?? "")?.[1] ?? "";
    if (!defs.has(id)) defs.set(id, name);
  }
  const score = /^%%(?:score|staves)\s+(.+)$/m.exec(abc)?.[1];
  const order = score ? score.replace(/[{}()[\]|]/g, " ").split(/\s+/).filter(Boolean) : [...defs.keys()];
  return order.map((id) => defs.get(id) ?? "");
}

/** Build MusicXML text from an ABC score. `abcjs` is the loaded abcjs module. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function abcToMusicXml(abcjs: any, abcIn: string, title: string): string {
  const abc = withDrumMap(abcIn);
  const tune = abcjs.parseOnly(abc)?.[0];
  if (!tune?.lines) throw new Error("unreadable score");
  const mf = tune.getMeterFraction?.() ?? { num: 4, den: 4 };
  const names = voiceNames(abc);
  const drumMap = percMap(abc);
  const staves: Staff[] = [];
  const subtitle = tune.lines.find((l: { subtitle?: { text: string } }) => l.subtitle)?.subtitle?.text ?? "";
  const composerLines: string[] = String(tune.metaText?.composer ?? "").split("\n").map((s: string) => s.trim()).filter(Boolean);
  const arranger = composerLines.find((l) => /^arr\.?\s/i.test(l));
  const composer = composerLines.filter((l) => l !== arranger).join(", ");
  const tempo = tune.metaText?.tempo as { duration?: number[]; bpm?: number; preString?: string } | undefined;

  for (const line of tune.lines) {
    if (!line.staff) continue;
    line.staff.forEach((st: any, si: number) => { // eslint-disable-line @typescript-eslint/no-explicit-any
      const isPerc = st.clef?.type === "perc";
      const staff = (staves[si] ??= {
        name: names[si] ?? (st.title?.[0] ?? ""), clef: st.clef?.type ?? "treble", fifths: isPerc ? 0 : fifthsOf(st.key?.accidentals),
        bracket: st.bracket, brace: st.brace, bars: [{ evs: [], left: [], right: [] }], perc: isPerc,
      });
      if (isPerc) staff.perc = true;
      const voice = st.voices?.[0] ?? []; // one voice per staff is what Drini writes
      let keyAcc = keyAccidentals(st.key?.accidentals);
      let speller = makeSpeller(keyAcc);
      let bar = staff.bars[staff.bars.length - 1]!;
      let tup: { left: number; mult: number; actual: number; normal: number } | null = null;
      const inWord: boolean[] = [];
      let endingOpen: string | null = null;
      const newBar = () => { bar = { evs: [], left: [], right: [] }; staff.bars.push(bar); };
      for (const el of voice) {
        if (el.el_type === "bar") {
          speller.newBar();
          const t: string = el.type ?? "bar_thin";
          const style = { bar_thin_thin: "light-light", bar_thin_thick: "light-heavy", bar_thick_thin: "heavy-light", bar_right_repeat: "light-heavy", bar_dbl_repeat: "light-heavy" }[t];
          if (bar.evs.length) {
            if (style) bar.right.push(`<bar-style>${style}</bar-style>`);
            if (el.endEnding && endingOpen) { bar.right.push(`<ending number="${endingOpen}" type="${t.includes("repeat") ? "stop" : "discontinue"}"/>`); endingOpen = null; }
            if (t === "bar_right_repeat" || t === "bar_dbl_repeat") bar.right.push('<repeat direction="backward"/>');
            newBar();
          } else if (el.endEnding && endingOpen) endingOpen = null;
          if (t === "bar_left_repeat" || t === "bar_dbl_repeat") bar.left.push('<bar-style>heavy-light</bar-style>', '<repeat direction="forward"/>');
          if (el.startEnding) { endingOpen = String(el.startEnding); bar.left.push(`<ending number="${esc(endingOpen)}" type="start">${esc(endingOpen)}.</ending>`); }
          continue;
        }
        if (el.el_type === "key") {
          keyAcc = keyAccidentals(el.accidentals); speller = makeSpeller(keyAcc);
          if (!staff.perc) bar.evs.push({ k: "attr", fifths: fifthsOf(el.accidentals) });
          continue;
        }
        if (el.el_type === "clef" && el.type && el.type !== "perc") { bar.evs.push({ k: "attr", clef: el.type }); continue; }
        if (el.el_type === "meter" && el.value?.[0]) { bar.evs.push({ k: "attr", beats: Number(el.value[0].num), beatType: Number(el.value[0].den) }); continue; }
        if (el.el_type !== "note" || !el.duration) continue;

        // directions and chord symbols before the note
        const marks: string[] = [];
        for (const d of (el.decoration ?? []) as string[]) {
          if (DYNAMICS.has(d)) bar.evs.push({ k: "dir", xml: `<direction placement="below"><direction-type><dynamics><${d}/></dynamics></direction-type></direction>` });
          else if (d === "crescendo(" || d === "<(") bar.evs.push({ k: "dir", xml: '<direction placement="below"><direction-type><wedge type="crescendo"/></direction-type></direction>' });
          else if (d === "diminuendo(" || d === ">(") bar.evs.push({ k: "dir", xml: '<direction placement="below"><direction-type><wedge type="diminuendo"/></direction-type></direction>' });
          else if (d === "crescendo)" || d === "diminuendo)" || d === "<)" || d === ">)") bar.evs.push({ k: "dir", xml: '<direction placement="below"><direction-type><wedge type="stop"/></direction-type></direction>' });
          else if (d === "segno") bar.evs.push({ k: "dir", xml: '<direction placement="above"><direction-type><segno/></direction-type></direction>' });
          else if (d === "coda") bar.evs.push({ k: "dir", xml: '<direction placement="above"><direction-type><coda/></direction-type></direction>' });
          else if (/^(D\.C\.|D\.S\.|fine|dacapo|dacoda)/i.test(d)) bar.evs.push({ k: "dir", xml: `<direction placement="above"><direction-type><words>${esc(d)}</words></direction-type></direction>` });
          else marks.push(d);
        }
        for (const c of (el.chord ?? []) as { name: string; position?: string }[]) {
          const pos = c.position ?? "default";
          const h = pos === "default" ? harmonyXml(c.name) : null;
          if (h) bar.evs.push({ k: "harm", xml: h });
          else bar.evs.push({ k: "dir", xml: `<direction placement="${pos === "below" ? "below" : "above"}"><direction-type><words${/^(rit|rall|a tempo|accel|dolce|espress|cantabile|swing|div|pizz|arco|trem|rubato|brushes|unis)/i.test(c.name) ? ' font-style="italic"' : ""}>${esc(c.name)}</words></direction-type></direction>` });
        }

        if (el.startTriplet) {
          const actual = Number(el.startTriplet);
          const mult = Number(el.tripletMultiplier ?? 2 / 3);
          tup = { left: Number(el.tripletR ?? actual), mult, actual, normal: Math.round(actual * mult) };
        }
        const nominal = el.duration * 4;
        const q = nominal * (tup ? tup.mult : 1);
        const mk = (p: any, gr = false): Pitch => { // eslint-disable-line @typescript-eslint/no-explicit-any
          const slurStart = (p.startSlur ?? []).map((s: { label: number }) => s.label);
          const slurStop = (p.endSlur ?? []) as number[];
          if (staff.perc) {
            const drum = drumMap.get(abcNoteName(p.pitch, p.accidental)) ?? drumMap.get(abcNoteName(p.pitch));
            const letter = ((p.pitch % 7) + 7) % 7;
            return { step: LETTERS[letter]!, alter: 0, octave: Math.floor(p.pitch / 7) + 4, tieStart: !!p.startTie, tieStop: !!p.endTie, slurStart, slurStop, drum: drum ?? { midi: 38 } };
          }
          const midi = gr ? makeSpeller(keyAcc).midi(p.pitch, p.accidental) : speller.midi(p.pitch, p.accidental);
          const letter = ((p.pitch % 7) + 7) % 7;
          const octave = Math.floor(p.pitch / 7) + 4;
          const natural = 12 * (octave + 1) + STEP_SEMIS[letter]!;
          return { step: LETTERS[letter]!, alter: midi - natural, octave, tieStart: !!p.startTie, tieStop: !!p.endTie, slurStart, slurStop };
        };
        const pitches = el.rest ? [] : (el.pitches ?? []).map((p: unknown) => mk(p));
        // slurs written on the note element itself
        if (pitches[0]) {
          for (const s of (el.startSlur ?? []) as { label: number }[]) pitches[0].slurStart.push(s.label);
          for (const s of (el.endSlur ?? []) as number[]) pitches[0].slurStop.push(s);
        }
        const grace = (el.gracenotes ?? []).map((g: unknown) => mk(g, true));
        const lyrics = ((el.lyric ?? []) as { syllable: string; divider: string }[]).map((l, verse) => {
          const cont = l.divider === "-";
          const was = inWord[verse] ?? false;
          inWord[verse] = cont;
          return { text: l.syllable, syllabic: cont ? (was ? "middle" : "begin") : was ? "end" : "single", extend: l.divider === "_" };
        });
        const ev: Ev = { k: "note", q, nominal, rest: !!el.rest, pitches, grace, marks, lyrics };
        if (tup) {
          ev.tuplet = { start: !!el.startTriplet, stop: false, actual: tup.actual, normal: tup.normal };
          tup.left -= 1;
          if (tup.left <= 0 || el.endTriplet) { ev.tuplet.stop = true; tup = null; }
        }
        if (el.startBeam) ev.beam = "begin"; else if (el.endBeam) ev.beam = "end";
        bar.evs.push(ev);
      }
    });
  }
  // beams: fill "continue" between begin and end
  for (const st of staves) for (const b of st.bars) {
    let open = false;
    for (const e of b.evs) if (e.k === "note") {
      if (e.beam === "begin") open = true; else if (e.beam === "end") open = false; else if (open) e.beam = "continue";
    }
    while (st.bars.length && !st.bars[st.bars.length - 1]!.evs.length && !st.bars[st.bars.length - 1]!.left.length) st.bars.pop();
  }

  // group staves into parts: braced staves (piano, harp, organ) become one part with several staves
  type Part = { name: string; staves: Staff[] };
  const parts: Part[] = [];
  for (let i = 0; i < staves.length; i++) {
    const s = staves[i]!;
    if (s.brace === "start") {
      const group = [s];
      while (i + 1 < staves.length && staves[i + 1]!.brace && staves[i + 1]!.brace !== "start") { group.push(staves[++i]!); if (staves[i]!.brace === "end") break; }
      const nm = group.map((g) => g.name).find((n) => n && !/\b(rh|lh)\b/i.test(n)) ?? group[0]!.name.replace(/\s*\b(rh|lh)\b/i, "") ?? "Piano";
      parts.push({ name: nm || "Piano", staves: group });
    } else parts.push({ name: s.name || `Part ${parts.length + 1}`, staves: [s] });
  }
  const nBars = Math.max(1, ...staves.map((s) => s.bars.length));
  const barQ = (mf.num * 4) / mf.den;
  const firstLen = Math.max(...staves.map((s) => (s.bars[0]?.evs ?? []).reduce((a, e) => a + (e.k === "note" ? e.q : 0), 0)));
  const pickup = firstLen > 0 && firstLen < barQ - 1e-6;

  const out: string[] = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 3.1 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">',
    '<score-partwise version="3.1">',
    `<work><work-title>${esc(tune.metaText?.title || title)}</work-title></work>`,
    subtitle ? `<movement-title>${esc(subtitle)}</movement-title>` : "",
    "<identification>",
    composer ? `<creator type="composer">${esc(composer)}</creator>` : "",
    `<creator type="arranger">${esc(arranger ?? "arr. DriniArranges")}</creator>`,
    "<rights>© DriniArranges</rights>",
    "<encoding><software>DriniArranges</software><supports element=\"accidental\" type=\"no\"/><supports element=\"beam\" type=\"yes\"/><supports element=\"stem\" type=\"no\"/></encoding>",
    "</identification>",
    `<credit page="1"><credit-type>title</credit-type><credit-words justify="center" valign="top" font-size="22">${esc(tune.metaText?.title || title)}</credit-words></credit>`,
    subtitle ? `<credit page="1"><credit-type>subtitle</credit-type><credit-words justify="center" valign="top" font-size="14">${esc(subtitle)}</credit-words></credit>` : "",
    composer ? `<credit page="1"><credit-type>composer</credit-type><credit-words justify="right" valign="top">${esc(composer)}</credit-words></credit>` : "",
    `<credit page="1"><credit-type>arranger</credit-type><credit-words justify="right" valign="top">${esc(arranger ?? "arr. DriniArranges")}</credit-words></credit>`,
    `<credit page="1"><credit-type>rights</credit-type><credit-words justify="center" valign="bottom" font-size="9">© DriniArranges</credit-words></credit>`,
    "<part-list>",
  ];
  // brackets for groups of single-staff parts ([V1 V2 V3 V4] in %%score)
  let groupNo = 0;
  parts.forEach((p, i) => {
    const s = p.staves[0]!;
    if (p.staves.length === 1 && s.bracket === "start") out.push(`<part-group type="start" number="${++groupNo}"><group-symbol>bracket</group-symbol><group-barline>yes</group-barline></part-group>`);
    const id = `P${i + 1}`;
    out.push(`<score-part id="${id}"><part-name>${esc(p.name)}</part-name>`);
    if (s.perc) {
      const used = new Set<number>();
      for (const b of s.bars) for (const e of b.evs) if (e.k === "note") for (const pt of e.pitches) if (pt.drum) used.add(pt.drum.midi);
      for (const m of [...used].sort((a, b) => a - b)) out.push(`<score-instrument id="${id}-I${m}"><instrument-name>${DRUM_LABEL[m] ?? `Drum ${m}`}</instrument-name></score-instrument>`);
      for (const m of [...used].sort((a, b) => a - b)) out.push(`<midi-instrument id="${id}-I${m}"><midi-channel>10</midi-channel><midi-unpitched>${m + 1}</midi-unpitched></midi-instrument>`);
    } else {
      const prog = PROGRAMS.find(([re]) => re.test(p.name))?.[1] ?? (p.staves.length > 1 ? 0 : undefined);
      out.push(`<score-instrument id="${id}-I1"><instrument-name>${esc(p.name)}</instrument-name></score-instrument>`);
      if (prog !== undefined) out.push(`<midi-instrument id="${id}-I1"><midi-channel>${i % 15 >= 9 ? (i % 15) + 2 : (i % 15) + 1}</midi-channel><midi-program>${prog + 1}</midi-program></midi-instrument>`);
    }
    out.push("</score-part>");
    if (p.staves.length === 1 && s.bracket === "end" && groupNo) out.push(`<part-group type="stop" number="${groupNo}"/>`);
  });
  out.push("</part-list>");

  parts.forEach((p, pi) => {
    const id = `P${pi + 1}`;
    const tr = writtenPitch(p.name);
    const steps: Record<number, number> = { 2: 1, 3: 2, 7: 4, 9: 5, 14: 8, 21: 12 };
    const shift = tr ? tr.semitones : 0;
    const dShift = tr ? steps[tr.semitones] ?? Math.round((tr.semitones * 7) / 12) : 0;
    const octaveDown = /contrabass|double bass|kontrabas|bass guitar|electric bass|bas elektrik/i.test(p.name);
    const octaveUp = /piccolo/i.test(p.name);
    const guitar = /guitar|kitar/i.test(p.name) && !octaveDown;
    const written = (pt: Pitch): Pitch => {
      if (!shift) return pt;
      const idx = LETTERS.indexOf(pt.step) + pt.octave * 7 + dShift;
      const letter = ((idx % 7) + 7) % 7;
      const octave = Math.floor(idx / 7);
      const midi = 12 * (pt.octave + 1) + STEP_SEMIS[LETTERS.indexOf(pt.step)]! + pt.alter + shift;
      return { ...pt, step: LETTERS[letter]!, octave, alter: midi - (12 * (octave + 1) + STEP_SEMIS[letter]!) };
    };
    out.push(`<part id="${id}">`);
    for (let mi = 0; mi < nBars; mi++) {
      const num = pickup ? mi : mi + 1;
      out.push(`<measure number="${num}"${pickup && mi === 0 ? ' implicit="yes"' : ""}>`);
      const first = p.staves[0]!.bars[mi];
      if (first?.left.length) {
        const rank = (x: string) => (x.startsWith("<bar-style") ? 0 : x.startsWith("<ending") ? 1 : 2);
        out.push(`<barline location="left">${[...first.left].sort((a, b) => rank(a) - rank(b)).join("")}</barline>`);
      }
      if (mi === 0) {
        const clefs = p.staves.map((s, k) => {
          const [sign, lineNo] = s.perc ? ["percussion", 2] : s.clef === "bass" ? ["F", 4] : s.clef === "alto" ? ["C", 3] : s.clef === "tenor" ? ["C", 4] : ["G", 2];
          const oct = guitar && sign === "G" ? "<clef-octave-change>-1</clef-octave-change>" : "";
          return `<clef${p.staves.length > 1 ? ` number="${k + 1}"` : ""}><sign>${sign}</sign><line>${lineNo}</line>${oct}</clef>`;
        }).join("");
        const transpose = shift
          ? `<transpose><diatonic>${-(dShift % 7)}</diatonic><chromatic>${-(shift % 12)}</chromatic>${shift >= 12 ? `<octave-change>${-Math.floor(shift / 12)}</octave-change>` : ""}</transpose>`
          : octaveDown ? "<transpose><diatonic>0</diatonic><chromatic>0</chromatic><octave-change>-1</octave-change></transpose>"
          : octaveUp ? "<transpose><diatonic>0</diatonic><chromatic>0</chromatic><octave-change>1</octave-change></transpose>" : "";
        const fifths = p.staves[0]!.perc ? 0 : p.staves[0]!.fifths;
        const keyF = writtenKey(fifths, shift);
        out.push(`<attributes><divisions>${DIV}</divisions><key><fifths>${keyF}</fifths></key><time><beats>${mf.num}</beats><beat-type>${mf.den}</beat-type></time>${p.staves.length > 1 ? `<staves>${p.staves.length}</staves>` : ""}${clefs}${transpose}</attributes>`);
        if (tempo?.bpm && pi === 0) {
          const unit = typeOf((tempo.duration?.[0] ?? 0.25) * 4);
          out.push(`<direction placement="above"><direction-type>${tempo.preString ? `<words font-weight="bold">${esc(tempo.preString)}</words></direction-type><direction-type>` : ""}<metronome><beat-unit>${unit.type}</beat-unit>${"<beat-unit-dot/>".repeat(unit.dots)}<per-minute>${tempo.bpm}</per-minute></metronome></direction-type><sound tempo="${Math.round(tempo.bpm * (tempo.duration?.[0] ?? 0.25) * 4)}"/></direction>`);
        }
      }
      p.staves.forEach((s, k) => {
        const b = s.bars[mi];
        const staffTag = p.staves.length > 1 ? `<staff>${k + 1}</staff>` : "";
        const voiceTag = `<voice>${k * 4 + 1}</voice>`;
        let total = 0;
        if (k > 0) {
          const prevLen = (p.staves[k - 1]!.bars[mi]?.evs ?? []).reduce((a, e) => a + (e.k === "note" ? Math.round(e.q * DIV) : 0), 0) || Math.round(barQ * DIV);
          out.push(`<backup><duration>${prevLen}</duration></backup>`);
        }
        if (!b || !b.evs.some((e) => e.k === "note")) {
          const d = Math.round((pickup && mi === 0 ? firstLen : barQ) * DIV);
          out.push(`<note><rest measure="yes"/><duration>${d}</duration>${voiceTag}${staffTag}</note>`);
          return;
        }
        for (const e of b.evs) {
          if (e.k === "attr") {
            const parts2: string[] = [];
            if (e.fifths !== undefined && !s.perc) {
              const f = writtenKey(e.fifths, shift);
              parts2.push(`<key${p.staves.length > 1 ? ` number="${k + 1}"` : ""}><fifths>${f}</fifths></key>`);
            }
            if (e.beats) parts2.push(`<time><beats>${e.beats}</beats><beat-type>${e.beatType}</beat-type></time>`);
            if (e.clef) { const [sign, lineNo] = e.clef === "bass" ? ["F", 4] : e.clef === "alto" ? ["C", 3] : e.clef === "tenor" ? ["C", 4] : ["G", 2]; parts2.push(`<clef${p.staves.length > 1 ? ` number="${k + 1}"` : ""}><sign>${sign}</sign><line>${lineNo}</line></clef>`); }
            if (parts2.length) out.push(`<attributes>${parts2.join("")}</attributes>`);
            continue;
          }
          if (e.k === "dir") { out.push(e.xml.replace("</direction>", `${staffTag}</direction>`)); continue; }
          if (e.k === "harm") { out.push(e.xml.replace("</harmony>", `${staffTag}</harmony>`)); continue; }
          const { type, dots } = typeOf(e.nominal);
          const dur = Math.max(1, Math.round(e.q * DIV));
          total += dur;
          const tm = e.tuplet ? `<time-modification><actual-notes>${e.tuplet.actual}</actual-notes><normal-notes>${e.tuplet.normal}</normal-notes></time-modification>` : "";
          const pitchXml = (pt: Pitch) => {
            if (pt.drum) return `<unpitched><display-step>${pt.step}</display-step><display-octave>${pt.octave}</display-octave></unpitched>`;
            const w = written(pt);
            return `<pitch><step>${w.step}</step>${w.alter ? `<alter>${w.alter}</alter>` : ""}<octave>${w.octave}</octave></pitch>`;
          };
          for (const g of e.grace) out.push(`<note><grace slash="yes"/>${pitchXml(g)}${voiceTag}<type>eighth</type>${staffTag}</note>`);
          if (e.rest) { out.push(`<note><rest/><duration>${dur}</duration>${voiceTag}<type>${type}</type>${"<dot/>".repeat(dots)}${tm}${staffTag}</note>`); continue; }
          e.pitches.forEach((pt, j) => {
            const ties = `${pt.tieStop ? '<tie type="stop"/>' : ""}${pt.tieStart ? '<tie type="start"/>' : ""}`;
            const inst = pt.drum ? `<instrument id="${id}-I${pt.drum.midi}"/>` : "";
            const head = pt.drum?.head ? `<notehead>${pt.drum.head === "x" ? "x" : esc(pt.drum.head)}</notehead>` : "";
            const beam = j === 0 && e.beam && e.nominal < 1 - 1e-6 ? `<beam number="1">${e.beam}</beam>` : "";
            const nots: string[] = [];
            if (pt.tieStop) nots.push('<tied type="stop"/>');
            if (pt.tieStart) nots.push('<tied type="start"/>');
            for (const sl of pt.slurStop) nots.push(`<slur type="stop" number="${(sl % 6) + 1}"/>`);
            for (const sl of pt.slurStart) nots.push(`<slur type="start" number="${(sl % 6) + 1}"/>`);
            if (j === 0) {
              if (e.tuplet?.start) nots.push(`<tuplet type="start" bracket="${e.nominal >= 1 ? "yes" : "no"}"/>`);
              if (e.tuplet?.stop) nots.push('<tuplet type="stop"/>');
              const art = e.marks.map((m) => ARTIC[m]).filter(Boolean).map((a) => `<${a}/>`);
              const orn = e.marks.map((m) => ORNAM[m]).filter(Boolean).map((a) => `<${a}/>`);
              const tech = e.marks.map((m) => TECH[m]).filter(Boolean).map((a) => `<${a}/>`);
              if (orn.length) nots.push(`<ornaments>${orn.join("")}</ornaments>`);
              if (tech.length) nots.push(`<technical>${tech.join("")}</technical>`);
              if (art.length) nots.push(`<articulations>${art.join("")}</articulations>`);
              if (e.marks.includes("fermata")) nots.push('<fermata type="upright"/>');
              if (e.marks.includes("arpeggio")) nots.push("<arpeggiate/>");
            }
            const lyr = j === 0 ? e.lyrics.map((l, v) => l.text ? `<lyric number="${v + 1}"><syllabic>${l.syllabic}</syllabic><text>${esc(l.text)}</text>${l.extend ? "<extend/>" : ""}</lyric>` : "").join("") : "";
            out.push(`<note>${j ? "<chord/>" : ""}${pitchXml(pt)}<duration>${dur}</duration>${ties}${inst}${voiceTag}<type>${type}</type>${"<dot/>".repeat(dots)}${tm}${head}${staffTag}${beam}${nots.length ? `<notations>${nots.join("")}</notations>` : ""}${lyr}</note>`);
          });
        }
        void total;
      });
      const right = p.staves[0]!.bars[mi]?.right ?? [];
      if (right.length) out.push(`<barline location="right">${right.join("")}</barline>`);
      else if (mi === nBars - 1) out.push('<barline location="right"><bar-style>light-heavy</bar-style></barline>');
      out.push("</measure>");
    }
    out.push("</part>");
  });
  out.push("</score-partwise>");
  return out.filter(Boolean).join("\n");
}
