// The three difficulty levels: what Drini is told for each one, and the limits the app checks in code.
// Easy is about grades 1–2, Intermediate about grades 3–5, Advanced grade 6 and up.

export type Level = "easy" | "intermediate" | "advanced";

export function levelOf(level: string | undefined): Level | null {
  const l = (level ?? "").toLowerCase();
  if (/easy|beginner|fillestar|lehtë|lehte/.test(l)) return "easy";
  if (/intermediate|mesatar/.test(l)) return "intermediate";
  if (/advanced|avancuar|përparuar/.test(l)) return "advanced";
  return null;
}

export const LEVEL_RULES: Record<Level, string> = {
  easy: `- Level Easy (about grades 1–2):
  - Rhythm: whole, half, quarter and a few eighth notes. No dotted eighths, sixteenths, triplets or other tuplets, no syncopation; rests on the beat.
  - Meter 2/4, 3/4 or 4/4; tempo slow to moderate (♩ = 60–100).
  - Key signature with at most 1 sharp or flat (C, G, F, Am, Em, Dm); no accidentals beyond the raised leading note in minor.
  - Melody mostly by step; leaps up to a fifth, a sixth at most.
  - Piano: right hand in one five-finger position per phrase, left hand one note or a fifth per bar (for beginner piano follow the beginner rules in the house style: right hand in one position, left hand one note per bar, I–IV–V). At most 3 notes in a chord, each hand spans a sixth at most; the hands mostly take turns rather than both playing busy lines.
  - Strings and wind: first position, no shifts, a comfortable key for the instrument, short phrases with clear breaths.
  - Expression: p, mf, f, simple slurs and staccato. No ornaments, grace notes or pedal.`,
  intermediate: `- Level Intermediate (about grades 3–5):
  - Rhythm: dotted rhythms, sixteenths in pairs or fours, triplets, simple syncopation and ties across the bar line. No quintuplets or other complex tuplets.
  - Meter 2/4, 3/4, 4/4, 2/2, 3/8, 6/8, 9/8 or 12/8; tempo up to about ♩ = 132.
  - Key signature with at most 3 sharps or flats; passing accidentals and secondary dominants are welcome.
  - Melody: leaps up to an octave, short scale runs.
  - Piano: position shifts, broken-chord and Alberti accompaniments, chords of up to 4 notes, each hand spans an octave at most; both hands active together, simple pedal.
  - Strings and wind: up to third position and a moderate range; simple double stops on strings.
  - Expression: the full dynamic range with crescendo and diminuendo, accents, tenuto, simple trills and grace notes, ritardando.`,
  advanced: `- Level Advanced (grade 6 and up):
  - Rhythm: anything, including quintuplets and other irregular groupings, hemiola, irregular meters (5/8, 7/8, as in Albanian valle) and fast passagework.
  - Any key, modulations, chromatic harmony and extended chords.
  - Melody: wide leaps, fast scales and arpeggios across the instrument's whole range.
  - Piano: octaves, full chords and spans of a ninth or tenth, hand crossings, independent voices within one hand, full pedal writing.
  - Strings and wind: high positions, double stops, harmonics, the extended range.
  - Expression: everything, including ornaments, rubato, colour markings and tempo changes.
  - Still write music that is idiomatic and playable; difficulty serves the music.`,
};

export function levelRules(level: string | undefined): string {
  const l = levelOf(level);
  return l ? LEVEL_RULES[l] : Object.values(LEVEL_RULES).join("\n");
}

type Limits = {
  shortest: number; // shortest note in whole notes
  dottedEighth: boolean;
  tuplets: "none" | "triplets" | "any";
  keyAcc: number; // sharps or flats in the key signature
  meters: string[] | null;
  tempo: number | null; // highest quarter-note tempo
  leap: number; // largest melodic leap in semitones, treble-type parts
  bassLeap: number; // bass-clef parts
  chordNotes: number; // keyboard chord size per hand
  chordSpan: number; // keyboard hand span in semitones
  ornaments: boolean;
};

const LIMITS: Record<Level, Limits> = {
  easy: { shortest: 1 / 8, dottedEighth: false, tuplets: "none", keyAcc: 1, meters: ["2/4", "3/4", "4/4"], tempo: 100, leap: 9, bassLeap: 12, chordNotes: 3, chordSpan: 9, ornaments: false },
  intermediate: { shortest: 1 / 16, dottedEighth: true, tuplets: "triplets", keyAcc: 3, meters: ["2/4", "3/4", "4/4", "2/2", "3/8", "6/8", "9/8", "12/8"], tempo: 132, leap: 12, bassLeap: 19, chordNotes: 4, chordSpan: 12, ornaments: true },
  advanced: { shortest: 0, dottedEighth: true, tuplets: "any", keyAcc: 7, meters: null, tempo: null, leap: 99, bassLeap: 99, chordNotes: 99, chordSpan: 16, ornaments: true },
};

const NAMES: Record<Level, string> = { easy: "Easy", intermediate: "Intermediate", advanced: "Advanced" };
const ORNAMENTS = /^(trill|mordent|lowermordent|uppermordent|pralltriller|turn|invertedturn|trillh)$/;
const STEP = [0, 2, 4, 5, 7, 9, 11];
const midiOf = (p: { pitch: number; accidental?: string }, keyAcc: Map<number, number>) => {
  const deg = ((p.pitch % 7) + 7) % 7;
  const oct = Math.floor(p.pitch / 7);
  const acc = p.accidental === "sharp" ? 1 : p.accidental === "flat" ? -1 : p.accidental === "dblsharp" ? 2 : p.accidental === "dblflat" ? -2 : p.accidental === "natural" ? 0 : keyAcc.get(deg) ?? 0;
  return 60 + oct * 12 + STEP[deg]! + acc;
};

/**
 * Checks a score against the level's limits. Returns one problem sentence per kind of issue,
 * naming the part and the first bar, so Drini (or the teacher) can find it.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function checkLevelWith(tune: any, abc: string, names: string[], level: string | undefined): string[] {
  const lv = levelOf(level);
  if (!lv) return [];
  const lim = LIMITS[lv];
  const name = NAMES[lv];
  const issues = new Map<string, string>();
  const note = (kind: string, text: string) => { if (!issues.has(kind)) issues.set(kind, text); };

  const mf = tune.getMeterFraction?.() ?? { num: 4, den: 4 };
  const meter = `${mf.num}/${mf.den}`;
  if (lim.meters && !lim.meters.includes(meter)) note("meter", `the meter ${meter} is beyond ${name} (use ${lim.meters.join(", ")})`);
  const q = /^Q:\s*(?:(\d+)\/(\d+)\s*=\s*)?(\d+)/m.exec(abc);
  if (q && lim.tempo) {
    const beat = q[1] ? Number(q[1]) / Number(q[2]) : 0.25;
    const perQuarter = Number(q[3]) * (beat / 0.25);
    if (perQuarter > lim.tempo + 0.5) note("tempo", `the tempo (♩ = ${Math.round(perQuarter)}) is too fast for ${name}; keep it at ♩ = ${lim.tempo} or slower`);
  }

  const barOf: number[] = [];
  for (const line of tune.lines ?? []) {
    if (!line.staff) continue;
    let idx = 0;
    for (const st of line.staff) {
      const perc = st.clef?.type === "perc";
      const accs = st.key?.accidentals ?? [];
      if (!perc && accs.length > lim.keyAcc) note("key", `the key signature has ${accs.length} ${accs[0]?.acc === "flat" ? "flats" : "sharps"}; ${name} allows at most ${lim.keyAcc}`);
      const keyAcc = new Map<number, number>();
      for (const a of accs) {
        const deg = "cdefgab".indexOf(String(a.note ?? "").toLowerCase());
        if (deg >= 0) keyAcc.set(deg, a.acc === "sharp" ? 1 : a.acc === "flat" ? -1 : 0);
      }
      for (const voice of st.voices ?? []) {
        const who = names[idx] ?? `Voice ${idx + 1}`;
        const keys = /piano|pian|\b(rh|lh)\b|keys|keyboard|organ|harp|primo|secondo/i.test(who);
        const bassClef = /^bass/.test(String(st.clef?.type ?? ""));
        let bar = barOf[idx] ?? 1;
        let prev: number | null = null;
        for (const el of voice) {
          if (el.el_type === "bar") { bar++; barOf[idx] = bar; continue; }
          if (el.el_type !== "note" || !el.duration) continue;
          const at = `${who}, around bar ${bar}`;
          if (el.startTriplet) {
            const n = el.startTriplet;
            if (lim.tuplets === "none") note("tuplet", `tuplets (${at}) are beyond ${name}`);
            else if (lim.tuplets === "triplets" && n !== 3) note("tuplet", `only triplets fit ${name}, not groups of ${n} (${at})`);
          }
          const d = el.duration;
          if (!el.rest && d < lim.shortest - 1e-6) note("short", `notes shorter than ${lim.shortest === 1 / 8 ? "an eighth" : "a sixteenth"} (${at}) are beyond ${name}`);
          if (!el.rest && !lim.dottedEighth && Math.abs(d - 3 / 16) < 1e-6) note("dotted", `dotted-eighth rhythms (${at}) are beyond ${name}`);
          if (!lim.ornaments && (el.gracenotes?.length || (el.decoration ?? []).some((x: string) => ORNAMENTS.test(x)))) note("orn", `ornaments and grace notes (${at}) are beyond ${name}`);
          if (el.rest || perc || !el.pitches?.length) continue;
          const midis = el.pitches.map((p: { pitch: number; accidental?: string }) => midiOf(p, keyAcc)).sort((a: number, b: number) => a - b);
          if (keys && midis.length > 1) {
            if (midis.length > lim.chordNotes) note("chord", `chords of ${midis.length} notes in one hand (${at}); ${name} allows ${lim.chordNotes}`);
            const span = midis[midis.length - 1]! - midis[0]!;
            if (span > lim.chordSpan) note("span", `a hand stretch of ${span} semitones (${at}); ${name} keeps each hand within ${lim.chordSpan === 9 ? "a sixth" : lim.chordSpan === 12 ? "an octave" : "a tenth"}`);
          }
          const top = bassClef ? midis[0]! : midis[midis.length - 1]!;
          const maxLeap = bassClef ? lim.bassLeap : lim.leap;
          if (prev !== null && Math.abs(top - prev) > maxLeap) note(bassClef ? "bleap" : "leap", `a leap of ${Math.abs(top - prev)} semitones (${at}); ${name} keeps leaps within ${maxLeap === 9 ? "a sixth" : maxLeap === 12 ? "an octave" : `${maxLeap} semitones`}`);
          prev = top;
        }
        idx++;
      }
    }
  }
  return [...issues.values()];
}
