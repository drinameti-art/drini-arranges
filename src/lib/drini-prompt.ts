// Picks the parts of Drini's house style that matter for one request, so the AI reads a focused
// rulebook instead of all of it: faster answers, lower cost and closer rule-following.
// The core rules (form, harmony, voice leading, ranges, dynamics, layout, staff rule) always go in and
// come first, so the shared beginning of the prompt can be cached by the AI service.
import { DRINI_STYLE } from "./drini-style";
import { OWN_EXAMPLES, type OwnExample } from "./drini-examples";

export type PromptContext = {
  ensemble?: string;
  style?: string;
  level?: string;
  /** Free text: the description, or a revision request. */
  text?: string;
  /** The current score, for revisions (instruments, drums and style are read from it). */
  abc?: string;
  /** The user confirmed they may arrange the requested piece. */
  rights?: boolean;
};

type Section = { num: number; title: string; body: string };

function parse(style: string): { intro: string; sections: Section[]; examples: string[] } {
  const exIdx = style.indexOf("\nExamples of the style");
  const main = exIdx >= 0 ? style.slice(0, exIdx) : style;
  const exText = exIdx >= 0 ? style.slice(exIdx + 1) : "";
  const parts = main.split(/\n(?=\d+\. [A-Z])/);
  const intro = parts.shift() ?? "";
  const sections = parts.map((p) => {
    const m = /^(\d+)\. ([^\n]*)/.exec(p);
    return { num: Number(m?.[1] ?? 0), title: m?.[2] ?? "", body: p.trimEnd() };
  });
  // examples: a heading line ending in ":" followed by an X: tune, separated by blank lines
  const lines = exText.split("\n");
  const head = lines.shift() ?? "";
  const examples: string[] = [];
  let cur: string[] = [];
  for (const l of lines) {
    if (/:\s*$/.test(l) && !/^[A-Za-z]:/.test(l) && cur.some((x) => /^X:/.test(x))) { examples.push(cur.join("\n").trim()); cur = []; }
    cur.push(l);
  }
  if (cur.some((x) => /^X:/.test(x))) examples.push(cur.join("\n").trim());
  return { intro: `${intro.trimEnd()}`, sections, examples: [head, ...examples] };
}

const P = parse(DRINI_STYLE);
const sec = (n: number) => P.sections.find((s) => s.num === n)?.body ?? "";

/** Paragraphs of a section (split at blank lines), for picking sub-guides. */
const paragraphs = (body: string) => body.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);

function has(re: RegExp, ...texts: (string | undefined)[]) {
  return texts.some((t) => !!t && re.test(t));
}

/** Instruments named in a score's V: lines. */
function scoreInstruments(abc: string | undefined): string {
  if (!abc) return "";
  return [...abc.matchAll(/^V:[^\n]*?(?:name|nm)="([^"]+)"/gm)].map((m) => m[1]).join(", ") + (/clef=perc/.test(abc) ? ", drums" : "");
}

export function styleFor(ctx: PromptContext): string {
  const ens = `${ctx.ensemble ?? ""} ${scoreInstruments(ctx.abc)}`;
  const all = `${ens} ${ctx.text ?? ""}`;
  const style = (ctx.style ?? "").toLowerCase();
  const piano = has(/piano|keyboard|organ|harp|player|primo|secondo|\b(rh|lh)\b|pop band|jazz trio/i, ens);
  const guitar = has(/guitar|kitar/i, ens);
  const soloish = has(/^\s*(solo piano|guitar|lead sheet)\s*$/i, ctx.ensemble ?? "") && !ctx.abc;
  const drums = has(/drum|perc|bateri|daull|tapan|band|trio|groove|beat\b/i, all) || /clef=perc/.test(ctx.abc ?? "");
  const easy = has(/easy|beginner|fillestar/i, ctx.level, ctx.text);
  const albanian = style === "folk" || has(/albanian|shqip|këngë|kenge|valle|kosov|iso-?polyph|daull|tapan/i, all);
  const jazz = style === "jazz" || has(/jazz|swing|bossa|xhaz/i, all);
  const named = (s: string) => style === s || has(new RegExp(`\\b${s}\\b`, "i"), ctx.text);

  const out: string[] = [P.intro];
  // core, in a fixed order
  for (const n of [1, 2, 3, 4]) out.push(sec(n));
  out.push(sec(5));
  if (piano || guitar) out.push(sec(6));
  out.push(sec(7), sec(8));
  if (!soloish) out.push(sec(9));

  // 10: only the sub-guides that fit
  const ten = paragraphs(sec(10));
  const pick10 = ten.filter((p, i) => {
    if (i === 0) return true; // heading
    if (/^Beginner/i.test(p)) return easy;
    if (/^Albanian songs/i.test(p)) return albanian;
    if (/^Piano 4 hands/i.test(p)) return has(/4 hands|four hands|duet|primo|secondo|katër duar/i, all);
    if (/^Flute and piano/i.test(p)) return has(/flute|flaut/i, ens) && piano;
    if (/^Two flutes/i.test(p)) return has(/flutes|two flute|2 flute/i, all);
    if (/^Jazz and swing/i.test(p)) return jazz;
    if (/^His own piano music/i.test(p)) return piano && !has(/violin|viola|cello|flute|choir|soprano|guitar|drum/i, ens);
    if (/^Anthems?|^Himni|anthem/i.test(p)) return has(/anthem|himn|hymn/i, all);
    return true; // headers and other general notes
  });
  if (pick10.length > 1) out.push(pick10.join("\n\n"));
  out.push(sec(11));

  // 12: the chosen style guide (and any other style the text asks for)
  const twelve = paragraphs(sec(12));
  const guides = twelve.slice(1).filter((p) => {
    const name = p.split(/[\s(]/)[0]!.toLowerCase();
    return named(name) || (name === "folk" && albanian) || (name === "jazz" && jazz);
  });
  if (guides.length) out.push([twelve[0], ...guides].join("\n\n"));

  // 13: drums only when there is a drum part
  if (drums) out.push(sec(13));

  // 14: the measurements for the chosen style
  const fourteen = sec(14).split(/\n(?=- [A-Z])/);
  const meas = fourteen.slice(1).filter((b) =>
    (/^- Classical/.test(b) && named("classical")) ||
    (/^- Lyrical/.test(b) && (named("lyrical") || named("romantic"))) ||
    (/^- Impressionist/.test(b) && (named("lyrical") || has(/film|dream|impression|debussy|ambient/i, ctx.text))) ||
    (/^- Jazz/.test(b) && jazz));
  if (meas.length) out.push([fourteen[0], ...meas].join("\n"));
  const fourPart = has(/choir|satb|chorale|hymn|himn|anthem|quartet|kuartet|soprano|alto\b|tenor|brass|four.part|kor\b/i, all);
  if (fourPart) out.push(sec(15));
  const stringsPiano = has(/violin|viola|cello|string|violinë|violë|kuartet/i, ens) && piano;
  if (stringsPiano) out.push(sec(16));

  // examples: the closest two or three
  const [exHead, ...examples] = P.examples;
  const score = (e: string) => {
    const h = e.split("\n")[0]!.toLowerCase();
    let s = 0;
    if (/strings|chorale/.test(h) && has(/string|quartet|orchestra|violin|choir|satb|anthem/i, all)) s += 2;
    if (/flute and piano/.test(h) && has(/flute/i, ens)) s += 3;
    if (/piano and strings/.test(h) && has(/piano/i, ens) && has(/violin|string/i, ens)) s += 3;
    if (/habanera/.test(h) && has(/violin|string|habanera|tango|dance/i, all)) s += 1;
    if (/albanian/.test(h) && albanian) s += 3;
    if (/jazz/.test(h) && jazz) s += 3;
    if (/beginner/.test(h) && easy) s += 3;
    return s;
  };
  const ranked = examples.map((e, i) => ({ e, i, s: score(e) })).sort((a, b) => b.s - a.s || a.i - b.i);
  const chosen = ranked.filter((r) => r.s > 0).slice(0, 3);
  const finalEx = (chosen.length ? chosen : ranked.slice(0, 2)).sort((a, b) => a.i - b.i).map((r) => r.e);
  out.push([exHead, ...finalEx].join("\n\n"));
  const own = ownExamples(ctx, jazz);
  if (own.length) {
    out.push([
      "Excerpts from Drin's own arrangements, the closest to this request. Follow how they are written: the accompaniment patterns, voicing and spacing, register, how the parts share the music and how the texture changes between sections. Never copy their melodies or harmonies into a new piece. Dynamics, slurs and articulations were not included; add them as the rules say. Where an excerpt differs from the rules above, the rules win.",
      ...own.map((e) => `${e.title} (${e.ensemble}, ${e.style}, ${e.level}): ${e.about}\n${e.abc}`),
    ].join("\n\n"));
  }

  return out.filter((x) => x && x.trim()).join("\n\n");
}

/** Whether a request has a drum part (to include the drum notation rules). */
export function wantsDrums(ctx: PromptContext): boolean {
  const all = `${ctx.ensemble ?? ""} ${scoreInstruments(ctx.abc)} ${ctx.text ?? ""}`;
  return /drum|perc|bateri|daull|tapan|band|trio|groove/i.test(all) || /clef=perc/.test(ctx.abc ?? "");
}

/** The one or two of Drin's own pieces closest to a request (none if nothing is close). */
export function ownExamples(ctx: PromptContext, jazz = false): OwnExample[] {
  if (jazz) return [];
  const ens = `${ctx.ensemble ?? ""} ${scoreInstruments(ctx.abc)}`.toLowerCase();
  const style = (ctx.style ?? "").toLowerCase();
  const level = (ctx.level ?? "").toLowerCase();
  const flute = /flute|flaut|piccolo|wind/.test(ens);
  const strings = /string|violin|viola|cello|quartet|orchestra/.test(ens);
  const piano = /piano|keyboard|\b(rh|lh)\b/.test(ens);
  const solo = piano && !flute && !strings && !/choir|guitar|drum|band|voice|soprano/.test(ens);
  const scored = OWN_EXAMPLES.map((e, i) => {
    const ee = e.ensemble.toLowerCase();
    let s = 0;
    if (flute && /flute|piccolo/.test(ee)) s += 4;
    if (strings && /string/.test(ee)) s += 4;
    if (solo && ee === "solo piano") s += 3;
    if (piano && /piano/.test(ee)) s += 1;
    if (style && e.style.toLowerCase() === style) s += 2;
    if (/romantic|lyric/.test(style) && e.style === "Lyrical") s += 1;
    if (level && e.level.toLowerCase() === level) s += 1;
    return { e, i, s };
  });
  return scored.filter((x) => x.s >= 4).sort((a, b) => b.s - a.s || a.i - b.i).slice(0, 2).map((x) => x.e);
}
