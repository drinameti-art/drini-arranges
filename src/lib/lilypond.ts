// ABC → LilyPond source, from abcjs's parsed tune. The LilyPond service (lilypond-server/) compiles it
// into a PDF with LilyPond's engraving. Written for what Drini produces: several staves with brackets
// and braces (piano, organ, harp as PianoStaff), transposing instruments shown at written pitch, guitar
// on the treble-8 clef, drums on a DrumStaff with standard drum notation, chords, rests, ties, slurs,
// tuplets, grace notes, dynamics, hairpins, articulations, ornaments, fermatas, text, chord symbols,
// lyrics (all verses), repeats with 1st/2nd endings, key/time/clef changes, pickups and the copyright.
import { keyAccidentals, makeSpeller } from "./harmony";
import { withDrumMap, writtenPitch } from "./abc-parts";

const NAMES = ["c", "d", "e", "f", "g", "a", "b"];
const STEP_SEMIS = [0, 2, 4, 5, 7, 9, 11];
const ALTER: Record<number, string> = { [-2]: "eses", [-1]: "es", 0: "", 1: "is", 2: "isis" };

const lyStr = (s: string) => `"${s.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;

function lyPitch(step: number, alter: number, octave: number): string {
  let n = NAMES[step]! + (ALTER[alter] ?? "");
  n = n.replace(/^ees/, "es").replace(/^aes/, "as");
  const marks = octave - 3;
  return n + (marks > 0 ? "'".repeat(marks) : ",".repeat(-marks));
}

/** Duration in quarter notes → LilyPond duration ("4.", "8", "2..") or null when it needs a tie. */
function lyDur(q: number): string | null {
  const base: [number, string][] = [[4, "1"], [2, "2"], [1, "4"], [0.5, "8"], [0.25, "16"], [0.125, "32"], [0.0625, "64"], [8, "\\breve"]];
  for (const [v, s] of base) {
    if (Math.abs(q - v) < 1e-6) return s;
    if (Math.abs(q - v * 1.5) < 1e-6) return `${s}.`;
    if (Math.abs(q - v * 1.75) < 1e-6) return `${s}..`;
  }
  return null;
}
/** Splits an odd duration (e.g. 5 eighths) into tied LilyPond durations. */
function splitDur(q: number): string[] {
  const out: string[] = [];
  let left = q;
  const vals = [6, 4, 3, 2, 1.5, 1, 0.75, 0.5, 0.375, 0.25, 0.125, 0.0625];
  while (left > 1e-6 && out.length < 8) {
    const v = vals.find((x) => x <= left + 1e-6) ?? left;
    out.push(lyDur(v) ?? "8");
    left -= v;
  }
  return out;
}

// marks
const DYN = new Set(["pppp", "ppp", "pp", "p", "mp", "mf", "f", "ff", "fff", "ffff", "sf", "sfz", "sff", "sffz", "fp", "sfp", "rfz", "fz"]);
const POST: Record<string, string> = {
  staccato: "-.", staccatissimo: "-!", accent: "->", emphasis: "->", tenuto: "--", marcato: "-^", fermata: "\\fermata",
  trill: "\\trill", mordent: "\\prall", lowermordent: "\\mordent", uppermordent: "\\prall", pralltriller: "\\prall", turn: "\\turn",
  invertedturn: "\\reverseturn", upbow: "\\upbow", downbow: "\\downbow", open: "\\open", thumb: "\\thumb", snap: "\\snappizzicato",
  arpeggio: "\\arpeggio", "crescendo(": "\\<", "<(": "\\<", "diminuendo(": "\\>", ">(": "\\>", "crescendo)": "\\!", "diminuendo)": "\\!", "<)": "\\!", ">)": "\\!",
  segno: "\\segno", coda: "\\coda",
};
const ITALIC_WORD = /^(rit|rall|a tempo|accel|dolce|espress|cantabile|swing|div|pizz|arco|trem|rubato|brushes|unis|legato|sempre|poco|molto|con|senza|sostenuto|tranquillo|marcato|leggiero|morendo|calando|smorz)/i;

// drums: General MIDI drum sound names (abcjs %%percmap) → LilyPond drum names
const LY_DRUM: Record<string, string> = {
  "acoustic-bass-drum": "bda", "bass-drum-1": "bd", "side-stick": "ss", "acoustic-snare": "sn", "hand-clap": "hc", "electric-snare": "sne",
  "low-floor-tom": "tomfl", "closed-hi-hat": "hhc", "high-floor-tom": "tomfh", "pedal-hi-hat": "hhp", "low-tom": "toml", "open-hi-hat": "hho",
  "low-mid-tom": "tomml", "hi-mid-tom": "tommh", "crash-cymbal-1": "cymc", "high-tom": "tomh", "ride-cymbal-1": "cymr", "chinese-cymbal": "cymch",
  "ride-bell": "rb", tambourine: "tamb", "splash-cymbal": "cyms", cowbell: "cb", "crash-cymbal-2": "cymcb", "ride-cymbal-2": "cymrb",
};
const GM_TO_LY: Record<number, string> = { 35: "bda", 36: "bd", 37: "ss", 38: "sn", 39: "hc", 40: "sne", 41: "tomfl", 42: "hhc", 43: "tomfh", 44: "hhp", 45: "toml", 46: "hho", 47: "tomml", 48: "tommh", 49: "cymc", 50: "tomh", 51: "cymr", 52: "cymch", 53: "rb", 54: "tamb", 55: "cyms", 56: "cb", 57: "cymcb", 59: "cymrb" };
function drumTable(abc: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const m of abc.matchAll(/^%%percmap[ \t]+(\S+)[ \t]+(\S+)/gm)) {
    const ly = /^\d+$/.test(m[2]!) ? GM_TO_LY[Number(m[2])] : LY_DRUM[m[2]!];
    if (ly) out.set(m[1]!, ly);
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

/** Chord symbol text as a LilyPond markup, with real flat and sharp signs. */
function chordMarkup(name: string): string {
  const parts = name.split(/([♭♯]|(?<=^[A-G])b|(?<=\/[A-G])b|(?<=^[A-G])#|(?<=\/[A-G])#)/).filter(Boolean);
  const inner = parts.map((p) => (p === "♭" || p === "b" ? '\\raise #0.5 \\fontsize #-2 \\flat' : p === "♯" || p === "#" ? '\\raise #0.6 \\fontsize #-3 \\sharp' : lyStr(p))).join(" ");
  return `\\markup \\sans \\concat { ${inner} }`;
}

/** A bar item that takes time (a note, rest, chord or tuplet/grace group), as opposed to a command. */
const isNoteItem = (x: string) => /^[a-gsrR<]|^[a-z]{2,5}\d|^\\(tuplet|grace|acciaccatura)/.test(x);
type Staff = {
  id: string; name: string; clef: string; perc: boolean; bracket?: string; brace?: string;
  key: string; bars: { items: string[]; len: number }[]; lyrics: string[][]; firstLen: number;
};

function keyCommand(key: { root?: string; acc?: string; mode?: string; accidentals?: { acc?: string }[] } | undefined): string {
  if (!key?.root || key.root === "none" || key.root === "HP" || key.root === "Hp") return "\\key c \\major";
  const step = "CDEFGAB".indexOf(key.root.toUpperCase());
  const alter = key.acc === "#" ? 1 : key.acc === "b" ? -1 : 0;
  const mode = (key.mode ?? "").toLowerCase();
  const m = mode.startsWith("m") && !mode.startsWith("mix") ? "\\minor" : mode.startsWith("dor") ? "\\dorian" : mode.startsWith("phr") ? "\\phrygian"
    : mode.startsWith("lyd") ? "\\lydian" : mode.startsWith("mix") ? "\\mixolydian" : mode.startsWith("loc") ? "\\locrian" : mode.startsWith("aeo") ? "\\minor" : "\\major";
  return `\\key ${lyPitch(step < 0 ? 0 : step, alter, 3).replace(/,+$/, "")} ${m}`;
}

function voiceNames(abc: string): { ids: string[]; names: string[] } {
  const defs = new Map<string, string>();
  for (const m of abc.matchAll(/^V:\s*(\S+)([^\n]*)$/gm)) {
    const id = m[1] ?? "";
    const name = /(?:name|nm)="([^"]+)"/.exec(m[2] ?? "")?.[1] ?? "";
    if (!defs.has(id)) defs.set(id, name);
  }
  const score = /^%%(?:score|staves)\s+(.+)$/m.exec(abc)?.[1];
  const ids = score ? score.replace(/[{}()[\]|]/g, " ").split(/\s+/).filter(Boolean) : [...defs.keys()];
  return { ids, names: ids.map((id) => defs.get(id) ?? "") };
}

function shortName(name: string): string {
  const n = name.replace(/\s+in\s+[A-G][♭b#♯]?$/i, "");
  const num = /\s(\d+|I+V?|IV)$/.exec(n)?.[1];
  const word = n.replace(/\s(\d+|I+V?|IV)$/, "");
  const abbr: [RegExp, string][] = [[/violin/i, "Vln."], [/viola/i, "Vla."], [/cello|violoncello/i, "Vc."], [/contrabass|double bass/i, "Cb."], [/flute/i, "Fl."], [/piccolo/i, "Picc."],
    [/oboe/i, "Ob."], [/clarinet/i, "Cl."], [/bassoon/i, "Bsn."], [/horn/i, "Hn."], [/trumpet/i, "Tpt."], [/trombone/i, "Tbn."], [/tuba/i, "Tba."], [/piano/i, "Pno."],
    [/guitar/i, /bass/i.test(word) ? "B. Gtr." : "Gtr."], [/drum/i, "Dr."], [/soprano/i, "S."], [/alto/i, "A."], [/tenor/i, "T."], [/^bass$/i, "B."], [/sax/i, "Sax."], [/harp/i, "Hp."], [/organ/i, "Org."]];
  const hit = abbr.find(([re]) => re.test(word))?.[1] ?? (word.length > 5 ? `${word.slice(0, 4)}.` : word);
  return num ? `${hit} ${num}` : hit;
}

/** Builds a LilyPond file (one \bookpart per score, so each starts on a new page). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function abcToLilypond(abcjs: any, scores: { abc: string; title?: string; instrument?: string }[], meta: { copyright: string; parts?: boolean }): string {
  const books = scores.map((s) => bookpart(abcjs, s.abc, s.title, !!meta.parts, s.instrument));
  return `\\version "2.24.0"
#(set-global-staff-size ${meta.parts ? 20 : 19})
\\header { tagline = ##f copyright = ${lyStr(meta.copyright)} }
\\paper {
  #(set-paper-size "a4")
  top-margin = 12\\mm bottom-margin = 12\\mm left-margin = 15\\mm right-margin = 15\\mm
  ragged-last-bottom = ##t
  system-system-spacing = #'((basic-distance . 14) (minimum-distance . 8) (padding . 2) (stretchability . 60))
  score-markup-spacing.basic-distance = #10
  markup-system-spacing.basic-distance = #12
  print-first-page-number = ##f
  oddHeaderMarkup = \\markup \\fill-line { \\unless \\on-first-page-of-part \\italic \\fromproperty #'header:title \\if \\should-print-page-number \\fromproperty #'page:page-number-string }
  evenHeaderMarkup = \\markup \\fill-line { \\if \\should-print-page-number \\fromproperty #'page:page-number-string \\unless \\on-first-page-of-part \\italic \\fromproperty #'header:title }
  oddFooterMarkup = \\markup \\fill-line { \\abs-fontsize #8 \\fromproperty #'header:copyright }
  evenFooterMarkup = \\markup \\fill-line { \\abs-fontsize #8 \\fromproperty #'header:copyright }
}
\\layout {
  \\context { \\Score
    \\override MetronomeMark.font-size = #0
    \\override VoltaBracket.font-size = #-1
  }
  \\context { \\Staff \\consists "Merge_rests_engraver" \\override TimeSignature.style = #'numbered }
  \\context { \\DrumStaff \\override TimeSignature.style = #'numbered }
  \\context { \\Lyrics \\override LyricText.font-size = #0 }
}
${books.join("\n")}
`;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function bookpart(abcjs: any, abcIn: string, titleOverride: string | undefined, parts: boolean, instrument?: string): string {
  const abc = withDrumMap(abcIn);
  const tune = abcjs.parseOnly(abc)?.[0];
  if (!tune?.lines) throw new Error("unreadable score");
  const mf = tune.getMeterFraction?.() ?? { num: 4, den: 4 };
  const barQ = (mf.num * 4) / mf.den;
  const { ids, names } = voiceNames(abc);
  const drums = drumTable(abc);
  const title = String(tune.metaText?.title || titleOverride || "");
  const subtitle = tune.lines.find((l: { subtitle?: { text: string } }) => l.subtitle)?.subtitle?.text ?? "";
  const composerLines = String(tune.metaText?.composer ?? "").split("\n").map((s) => s.trim()).filter(Boolean);
  const arranger = composerLines.find((l) => /^arr\.?\s/i.test(l)) ?? "arr. DriniArranges";
  const composer = composerLines.filter((l) => !/^arr\.?\s/i.test(l)).join(", ");
  const tempo = tune.metaText?.tempo as { duration?: number[]; bpm?: number; preString?: string; postString?: string } | undefined;

  const staves: Staff[] = [];
  const firstLine = tune.lines.find((l: { staff?: unknown }) => l.staff);
  for (const line of tune.lines) {
    if (!line.staff) continue;
    line.staff.forEach((st: any, si: number) => { // eslint-disable-line @typescript-eslint/no-explicit-any
      const perc = st.clef?.type === "perc";
      const staff = (staves[si] ??= {
        id: `v${si}`, name: names[si] || st.title?.[0] || instrument || "", clef: st.clef?.type ?? "treble", perc, bracket: st.bracket, brace: st.brace,
        key: perc ? "" : keyCommand(st.key), bars: [{ items: [], len: 0 }], lyrics: [], firstLen: 0,
      });
      if (perc) staff.perc = true;
      const voice = st.voices?.[0] ?? [];
      let speller = makeSpeller(keyAccidentals(st.key?.accidentals));
      let keyAcc = keyAccidentals(st.key?.accidentals);
      let bar = staff.bars[staff.bars.length - 1]!;
      let tup: { left: number; mult: number; actual: number; normal: number } | null = null;
      let tupOpen = false;
      let slurDepth = 0;
      const inWord: boolean[] = [];
      const lead = si === 0; // bar lines, repeats and endings are written once, in the first staff
      let endingOpen = false;
      void slurDepth;
      for (const el of voice) {
        if (el.el_type === "bar") {
          speller.newBar();
          const t: string = el.type ?? "bar_thin";
          if (tupOpen) { bar.items.push("}"); tupOpen = false; tup = null; }
          const cmds: string[] = [];
          let style = "";
          if (lead) {
            if (el.endEnding && endingOpen) { cmds.push("(volta #f)"); endingOpen = false; }
            if (el.startEnding) { cmds.push(`(volta ${lyStr(`${el.startEnding}.`)})`); endingOpen = true; }
            if (t === "bar_right_repeat" || t === "bar_dbl_repeat") cmds.push("end-repeat");
            if (t === "bar_left_repeat" || t === "bar_dbl_repeat") cmds.push("start-repeat");
            if (!cmds.some((c) => c.includes("repeat"))) style = t === "bar_thin_thin" ? '\\bar "||"' : t === "bar_thin_thick" ? '\\bar "|."' : t === "bar_thick_thin" ? '\\bar ".|"' : "";
          }
          const hasNotes = bar.items.some(isNoteItem);
          if (style) bar.items.push(style);
          const set = cmds.length ? `\\set Score.repeatCommands = #'(${cmds.join(" ")})` : "";
          if (hasNotes) {
            bar = { items: set ? [set] : [], len: 0 };
            staff.bars.push(bar);
          } else if (set) bar.items.push(set);
          continue;
        }
        if (el.el_type === "key") {
          keyAcc = keyAccidentals(el.accidentals); speller = makeSpeller(keyAcc);
          if (!staff.perc) bar.items.push(keyCommand(el));
          continue;
        }
        if (el.el_type === "clef" && el.type && el.type !== "perc") { bar.items.push(`\\clef ${el.type === "bass" ? "bass" : el.type === "alto" ? "alto" : el.type === "tenor" ? "tenor" : "treble"}`); continue; }
        if (el.el_type === "meter" && el.value?.[0]) { bar.items.push(`\\time ${el.value[0].num}/${el.value[0].den}`); continue; }
        if (el.el_type !== "note" || !el.duration) continue;

        if (el.startTriplet) {
          const actual = Number(el.startTriplet);
          const mult = Number(el.tripletMultiplier ?? 2 / 3);
          tup = { left: Number(el.tripletR ?? actual), mult, actual, normal: Math.round(actual * mult) };
          bar.items.push(`\\tuplet ${tup.actual}/${tup.normal} {`);
          tupOpen = true;
        }
        const nominal = el.duration * 4;
        const real = nominal * (tup ? tup.mult : 1);
        const pre: string[] = [];
        const post: string[] = [];
        for (const d of (el.decoration ?? []) as string[]) {
          if (DYN.has(d)) post.push(`\\${d}`);
          else if (POST[d]) post.push(POST[d]!);
          else if (d === "breath") post.push("\\breathe");
          else if (/^(D\.C\.|D\.S\.|fine)/i.test(d)) post.push(`^\\markup \\italic ${lyStr(d)}`);
        }
        for (const c of (el.chord ?? []) as { name: string; position?: string }[]) {
          const pos = c.position ?? "default";
          if (pos === "default") post.push(`^${chordMarkup(c.name)}`);
          else post.push(`${pos === "below" ? "_" : "^"}\\markup ${ITALIC_WORD.test(c.name) ? "\\italic " : ""}${lyStr(c.name)}`);
        }
        // grace notes
        if (el.gracenotes?.length) {
          const gs = (el.gracenotes as any[]).map((g) => { // eslint-disable-line @typescript-eslint/no-explicit-any
            if (staff.perc) return `${drums.get(abcNoteName(g.pitch, g.accidental)) ?? "sn"}16`;
            const midi = makeSpeller(keyAcc).midi(g.pitch, g.accidental);
            const step = ((g.pitch % 7) + 7) % 7, octave = Math.floor(g.pitch / 7) + 4;
            return `${lyPitch(step, midi - (12 * (octave + 1) + STEP_SEMIS[step]!), octave)}16`;
          });
          gs[0] = gs[0]!.replace(/16$/, el.gracenotes.length > 1 ? "16" : "8");
          pre.push(`${(el.gracenotes as { acciaccatura?: boolean }[])[0]?.acciaccatura ? "\\acciaccatura" : "\\grace"} { ${gs.join(" ")} }`);
        }
        const pitches = (el.pitches ?? []) as { pitch: number; accidental?: string; startTie?: unknown; endTie?: boolean; startSlur?: { label: number }[]; endSlur?: number[] }[];
        const names2 = pitches.map((p) => {
          if (staff.perc) return drums.get(abcNoteName(p.pitch, p.accidental)) ?? drums.get(abcNoteName(p.pitch)) ?? "sn";
          const midi = speller.midi(p.pitch, p.accidental);
          const step = ((p.pitch % 7) + 7) % 7, octave = Math.floor(p.pitch / 7) + 4;
          return lyPitch(step, midi - (12 * (octave + 1) + STEP_SEMIS[step]!), octave) + (p.accidental && !staff.perc ? "!" : "");
        });
        const tie = pitches.some((p) => p.startTie) || !!el.startTie;
        const slurStarts = pitches.reduce((a, p) => a + (p.startSlur?.length ?? 0), 0) + ((el.startSlur as unknown[] | undefined)?.length ?? 0);
        const slurEnds = pitches.reduce((a, p) => a + (p.endSlur?.length ?? 0), 0) + ((el.endSlur as unknown[] | undefined)?.length ?? 0);
        const durs = lyDur(nominal) ? [lyDur(nominal)!] : splitDur(nominal);
        let head: string;
        if (el.rest) head = el.rest.type === "invisible" || el.rest.type === "spacer" ? "s" : "r";
        else head = names2.length > 1 ? `<${names2.join(" ")}>` : names2[0] ?? "r";
        const noteParts = durs.map((d, i) => `${head}${d}${i < durs.length - 1 && !el.rest ? "~" : ""}`);
        let ends = "";
        for (let i = 0; i < slurEnds && slurDepth > 0; i++) { ends += slurDepth > 1 ? "\\)" : ")"; slurDepth--; }
        let starts = "";
        for (let i = 0; i < slurStarts; i++) { starts += slurDepth >= 1 ? "\\(" : "("; slurDepth++; }
        const first = noteParts[0]!;
        noteParts[0] = `${first}${ends}${post.join("")}`;
        noteParts[noteParts.length - 1] = `${noteParts[noteParts.length - 1]}${tie ? "~" : ""}${starts}`;
        bar.items.push(...pre, ...noteParts);
        bar.len += real;
        // lyrics: one syllable (or a placeholder) per sung note, rests skipped; tied continuations get none
        if (!el.rest && !staff.perc && !pitches.some((p) => p.endTie)) {
          const ly = (el.lyric ?? []) as { syllable: string; divider: string }[];
          const verses = Math.max(staff.lyrics.length, ly.length);
          for (let v = 0; v < verses; v++) {
            const arr = (staff.lyrics[v] ??= []);
            const l = ly[v];
            if (!l || !l.syllable) { arr.push("_"); inWord[v] = false; continue; }
            const word = l.syllable.replace(/\s+/g, "~");
            arr.push(`${lyStr(word)}${l.divider === "-" ? " --" : l.divider === "_" ? " __" : ""}`);
            inWord[v] = l.divider === "-";
          }
        }
        if (tup) {
          tup.left -= 1;
          if (tup.left <= 0 || el.endTriplet) { bar.items.push("}"); tupOpen = false; tup = null; }
        }
      }
      // close the voice's last bar (an ending still open at the end of the piece is closed here)
      if (tupOpen) bar.items.push("}");
      if (lead && endingOpen) { bar.items.push("\\set Score.repeatCommands = #'((volta #f))"); endingOpen = false; }
      void inWord;
    });
  }
  // bars: split each staff's flat item list into bars at the bar-check markers written above
  // (bar items were collected per bar already; drop empty trailing bars)
  for (const s of staves) {
    // a trailing bar that holds only commands (a final repeat sign) is merged into the bar before it
    while (s.bars.length > 1 && !s.bars[s.bars.length - 1]!.items.some(isNoteItem)) {
      const last = s.bars.pop()!;
      s.bars[s.bars.length - 1]!.items.push(...last.items);
    }
    s.firstLen = s.bars[0]?.len ?? 0;
  }
  void firstLine;
  return renderBookpart({ staves, title, subtitle, composer, arranger, tempo, mf, barQ, parts, ids });
}

function renderBookpart(o: {
  staves: Staff[]; title: string; subtitle: string; composer: string; arranger: string;
  tempo: { duration?: number[]; bpm?: number; preString?: string } | undefined; mf: { num: number; den: number }; barQ: number; parts: boolean; ids: string[];
}): string {
  const { staves, mf, barQ } = o;
  const pickupQ = Math.max(0, ...staves.map((s) => s.firstLen));
  const pickup = pickupQ > 0 && pickupQ < barQ - 1e-6 ? lyDur(pickupQ) : null;
  const tempoCmd = o.tempo?.bpm
    ? `\\tempo ${o.tempo.preString ? `${lyStr(o.tempo.preString)} ` : ""}${lyDur((o.tempo.duration?.[0] ?? 0.25) * 4) ?? "4"} = ${o.tempo.bpm}`
    : o.tempo?.preString ? `\\tempo ${lyStr(o.tempo.preString)}` : "";

  const music = (s: Staff, idx: number) => {
    const lines: string[] = [];
    s.bars.forEach((b, bi) => {
      const notes = b.items.filter((x) => x !== "|");
      if (!notes.some(isNoteItem) && !(pickup && bi === 0)) lines.push(`${notes.join(" ")} R${lyDur(barQ) ?? `1*${mf.num}/${mf.den}`} |`.trim());
      else lines.push(`${notes.join(" ")} |`);
    });
    const head = [
      s.perc ? "" : s.clef === "bass" ? "\\clef bass" : s.clef === "alto" ? "\\clef alto" : s.clef === "tenor" ? "\\clef tenor" : /guitar|kitar/i.test(s.name) && !/bass/i.test(s.name) ? "\\clef \"treble_8\"" : "\\clef treble",
      s.perc ? "" : s.key,
      `\\time ${mf.num}/${mf.den}`,
      idx === 0 && tempoCmd ? tempoCmd : "",
      pickup ? `\\partial ${pickup}` : "",
      o.parts ? "\\compressEmptyMeasures" : "",
    ].filter(Boolean).join(" ");
    return `${head}\n    ${lines.join("\n    ")}`;
  };

  const staffBlock = (s: Staff, idx: number, inPiano: boolean): string => {
    const name = s.name;
    const withBlock = inPiano ? "" : ` \\with { instrumentName = ${lyStr(name)} shortInstrumentName = ${lyStr(shortName(name))} }`;
    if (s.perc) return `\\new DrumStaff${withBlock} \\drummode {\n    ${music(s, idx)}\n  }`;
    const tr = writtenPitch(name);
    const from: Record<number, string> = { 2: "bes", 3: "a", 7: "f", 9: "es", 14: "bes,", 21: "es," };
    let body = `{\n    ${music(s, idx)}\n  }`;
    if (tr && from[tr.semitones]) body = `{ \\transposition ${from[tr.semitones]} \\transpose ${from[tr.semitones]} c' ${body} }`;
    else if (/guitar|kitar/i.test(name) && !/bass/i.test(name)) body = `{ \\transpose c' c ${body} }`; // written an octave above the sound
    const lyr = s.lyrics.map((v) => `\\new Lyrics \\lyricsto ${lyStr(s.id)} { \\set ignoreMelismata = ##t ${v.join(" ")} }`).join("\n  ");
    return `\\new Staff = ${lyStr(`${s.id}-staff`)}${withBlock} \\new Voice = ${lyStr(s.id)} ${body}${lyr ? `\n  ${lyr}` : ""}`;
  };

  // groups: braces (piano/organ/harp) → PianoStaff; brackets → StaffGroup
  const blocks: string[] = [];
  for (let i = 0; i < staves.length; i++) {
    const s = staves[i]!;
    if (s.brace === "start") {
      const group = [s];
      while (i + 1 < staves.length && staves[i + 1]!.brace && staves[i + 1]!.brace !== "start") { group.push(staves[++i]!); if (staves[i]!.brace === "end") break; }
      const nm = group.map((g) => g.name).find((n) => n && !/\b(rh|lh)\b/i.test(n)) ?? "Piano";
      blocks.push(`\\new PianoStaff \\with { instrumentName = ${lyStr(nm)} shortInstrumentName = ${lyStr(shortName(nm))} } <<\n  ${group.map((g) => staffBlock(g, staves.indexOf(g), true)).join("\n  ")}\n  >>`);
    } else if (s.bracket === "start") {
      const group = [s];
      while (i + 1 < staves.length && staves[i + 1]!.bracket && staves[i + 1]!.bracket !== "start") { group.push(staves[++i]!); if (staves[i]!.bracket === "end") break; }
      blocks.push(group.length > 1 ? `\\new StaffGroup <<\n  ${group.map((g) => staffBlock(g, staves.indexOf(g), false)).join("\n  ")}\n  >>` : staffBlock(s, i, false));
    } else blocks.push(staffBlock(s, i, false));
  }
  const header = [
    `title = ${lyStr(o.title)}`,
    o.subtitle ? `subtitle = ${lyStr(o.subtitle)}` : "",
    o.composer ? `composer = ${lyStr(o.composer)}` : "",
    `arranger = ${lyStr(o.arranger)}`,
  ].filter(Boolean).join(" ");
  return `\\bookpart {
  \\header { ${header} }
  \\score {
  <<
  ${blocks.join("\n  ")}
  >>
  \\layout { }
  }
}`;
}
