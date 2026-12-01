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

export function reflowAbc(abc: string, perLine = 4): string {
  const all = abc.replace(/\r\n?/g, "\n").split("\n");
  const k = all.findIndex((l) => /^K:/.test(l));
  if (k < 0) return abc;
  const head = all.slice(0, k + 1);
  const prelude: string[] = [];
  const music = new Map<string, string[]>();
  const order: string[] = [];
  let cur = "_";
  let started = false;
  for (const line of all.slice(k + 1)) {
    if (!line.trim()) continue;
    if (/^w:/i.test(line)) return abc; // lyrics follow the original line breaks
    const inl = INLINE_V.exec(line);
    if (inl) {
      cur = inl[1]!;
      started = true;
      if (!music.has(cur)) { music.set(cur, []); order.push(cur); }
      music.get(cur)!.push(line.slice(inl[0].length));
      continue;
    }
    const def = DEF_V.exec(line);
    if (def) {
      if (started) return abc; // a voice switched by a separate line mid-piece: keep as written
      prelude.push(line);
      continue;
    }
    if (/^%%|^%|^[A-Za-z]:/.test(line)) {
      if (started) return abc; // a field (key, meter, part, text) between lines of music
      prelude.push(line);
      continue;
    }
    started = true;
    if (!music.has(cur)) { music.set(cur, []); order.push(cur); }
    music.get(cur)!.push(line);
  }
  if (!order.length) return abc;
  const bars = order.map((id) => splitBars(music.get(id)!.join(" ")));
  const n = bars[0]!.length;
  if (!n || bars.some((b) => b.length !== n)) return abc;
  // a pickup (shorter first bar) stays with the first full line
  const out: string[] = [...head, ...prelude];
  const single = order.length === 1 && order[0] === "_";
  for (let start = 0; start < n; start += perLine) {
    order.forEach((id, v) => {
      const chunk = bars[v]!.slice(start, start + perLine).join(" ");
      out.push(single ? chunk : `[V:${id}] ${chunk}`);
    });
  }
  return out.join("\n");
}
