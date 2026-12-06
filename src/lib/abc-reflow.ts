// Lays a score out for the screen with a fixed number of bars per line (system), so a piece reads
// top to bottom: the first bars at the top, the rest below, nothing squeezed or cut off at the side.
// The music is unchanged; only the line breaks move. When a score has something that a re-layout
// could disturb (lyrics, changes of key or meter between lines, mismatched voices), it is left as written.

const INLINE_V = /^\s*\[V:\s*([^\]\s]+)[^\]]*\]\s?/;
const DEF_V = /^V:\s*(\S+)/;

/** Splits one voice's music into bars, each ending with its bar line. */
export function splitBars(music: string): string[] {
  const bars: string[] = [];
  let cur = "";
  let i = 0;
  const skipTo = (end: string) => {
    const j = music.indexOf(end, i + 1);
    const stop = j < 0 ? music.length : j + 1;
    cur += music.slice(i, stop);
    i = stop;
  };
  while (i < music.length) {
    const c = music[i]!;
    if (c === '"') { skipTo('"'); continue; }
    if (c === "!") { skipTo("!"); continue; }
    if (c === "{") { skipTo("}"); continue; }
    if (c === "[" && /^\[[A-Za-z]:/.test(music.slice(i, i + 3))) { skipTo("]"); continue; }
    if (c === "%") { i = music.length; continue; }
    if (c === "|" || (c === ":" && /[|:]/.test(music[i + 1] ?? "")) || (c === "[" && music[i + 1] === "|")) {
      let j = i;
      while (j < music.length && (/[|:\]]/.test(music[j]!) || (music[j] === "[" && /[|\d]/.test(music[j + 1] ?? "")) || (/\d/.test(music[j]!) && /[|[]/.test(music[j - 1] ?? "")))) j++;
      const bar = music.slice(i, j);
      if (cur.trim()) { bars.push(`${cur.trim()} ${bar}`); cur = ""; }
      else cur = bar; // a bar line at the very start (e.g. "|:") belongs to the next bar
      i = j;
      continue;
    }
    cur += c;
    i++;
  }
  if (cur.trim()) bars.push(cur.trim());
  return bars;
}

type Parsed = { head: string[]; prelude: string[]; order: string[]; bars: string[][]; single: boolean };

/** Header, voices and bars of a score, or null when its layout can't be safely re-cut. */
function parseScore(abc: string, dropLyrics: boolean): Parsed | null {
  const all = abc.replace(/\r\n?/g, "\n").split("\n");
  const k = all.findIndex((l) => /^K:/.test(l));
  if (k < 0) return null;
  const head = all.slice(0, k + 1);
  const prelude: string[] = [];
  const music = new Map<string, string[]>();
  const order: string[] = [];
  let cur = "_";
  let started = false;
  for (const line of all.slice(k + 1)) {
    if (!line.trim()) continue;
    if (/^w:/i.test(line)) { if (dropLyrics) continue; return null; } // lyrics follow the original line breaks
    const inl = INLINE_V.exec(line);
    if (inl) {
      cur = inl[1]!;
      started = true;
      if (!music.has(cur)) { music.set(cur, []); order.push(cur); }
      music.get(cur)!.push(line.slice(inl[0].length));
      continue;
    }
    if (DEF_V.test(line) || /^%%|^%|^[A-Za-z]:/.test(line)) {
      if (started) return null; // a voice switch or field (key, meter, part, text) between lines of music
      prelude.push(line);
      continue;
    }
    started = true;
    if (!music.has(cur)) { music.set(cur, []); order.push(cur); }
    music.get(cur)!.push(line);
  }
  if (!order.length) return null;
  const bars = order.map((id) => splitBars(music.get(id)!.join(" ")));
  const n = bars[0]!.length;
  if (!n || bars.some((b) => b.length !== n)) return null;
  return { head, prelude, order, bars, single: order.length === 1 && order[0] === "_" };
}

export function reflowAbc(abc: string, perLine = 4): string {
  const p = parseScore(abc, false);
  if (!p) return abc;
  const n = p.bars[0]!.length;
  const out: string[] = [...p.head, ...p.prelude];
  for (let start = 0; start < n; start += perLine) {
    p.order.forEach((id, v) => {
      const chunk = p.bars[v]!.slice(start, start + perLine).join(" ");
      out.push(p.single ? chunk : `[V:${id}] ${chunk}`);
    });
  }
  return out.join("\n");
}

/**
 * The first bars of a score, every part, for a short listening preview (no lyrics). The last bar line
 * becomes a final bar line. Null when the score can't be cut safely.
 */
export function excerptAbc(abc: string, bars = 8): string | null {
  const p = parseScore(abc, true);
  if (!p) return null;
  const out: string[] = [...p.head.filter((l) => !/^[TCZ]:/.test(l)), ...p.prelude];
  p.order.forEach((id, v) => {
    const chunk = p.bars[v]!.slice(0, bars).join(" ").replace(/(?:\|\]|\|\||:\|\]?|\|)\s*$/, "|]");
    out.push(p.single ? chunk : `[V:${id}] ${chunk}`);
  });
  return out.join("\n");
}
