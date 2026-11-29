// Score → PDF file, without a print dialog. abcjs engraves the score as SVG; this turns that SVG into
// PDF vector graphics (every glyph, staff line and slur stays sharp at any zoom), lays the systems out on
// A4 pages with even vertical spacing, and adds a running header, page numbers and the copyright line.
// Text uses the PDF standard fonts (Times / Helvetica, Windows-1252, so Albanian ë and ç work); flats,
// sharps and naturals in chord symbols and text are drawn as vector glyphs.

// ---------- a tiny element tree (built from the live DOM in the browser, or from tests) ----------
type Attrs = {
  [k: string]: string | undefined;
  width?: string; height?: string; viewBox?: string; transform?: string; visibility?: string; display?: string; opacity?: string;
  d?: string; x?: string; y?: string; x1?: string; y1?: string; x2?: string; y2?: string; points?: string;
  cx?: string; cy?: string; rx?: string; ry?: string; r?: string; fill?: string; stroke?: string; dy?: string;
};
export type SvgNode = { tag: string; attrs: Attrs; children: (SvgNode | string)[] };

export function fromDom(el: Element): SvgNode {
  const attrs: Attrs = {};
  for (const a of Array.from(el.attributes)) attrs[a.name] = a.value;
  const children: (SvgNode | string)[] = [];
  el.childNodes.forEach((c) => {
    if (c.nodeType === 1) children.push(fromDom(c as Element));
    else if (c.nodeType === 3 && c.textContent) children.push(c.textContent);
  });
  return { tag: el.tagName.toLowerCase(), attrs, children };
}

// ---------- geometry ----------
type M = [number, number, number, number, number, number];
const I: M = [1, 0, 0, 1, 0, 0];
const mul = (m: M, n: M): M => [
  m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5],
];
const ap = (m: M, x: number, y: number): [number, number] => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

function parseTransform(t: string | undefined): M {
  let m = I;
  if (!t) return m;
  for (const [, fn, args] of t.matchAll(/(\w+)\s*\(([^)]*)\)/g)) {
    const a = (args ?? "").split(/[\s,]+/).filter(Boolean).map(Number);
    if (fn === "translate") m = mul(m, [1, 0, 0, 1, a[0] ?? 0, a[1] ?? 0]);
    else if (fn === "scale") m = mul(m, [a[0] ?? 1, 0, 0, a[1] ?? a[0] ?? 1, 0, 0]);
    else if (fn === "matrix" && a.length === 6) m = mul(m, a as M);
    else if (fn === "rotate") {
      const r = ((a[0] ?? 0) * Math.PI) / 180, cx = a[1] ?? 0, cy = a[2] ?? 0;
      m = mul(m, [1, 0, 0, 1, cx, cy]);
      m = mul(m, [Math.cos(r), Math.sin(r), -Math.sin(r), Math.cos(r), 0, 0]);
      m = mul(m, [1, 0, 0, 1, -cx, -cy]);
    }
  }
  return m;
}

/** Path data → absolute moveto / lineto / curveto / close segments. */
type Seg = ["M" | "L", number, number] | ["C", number, number, number, number, number, number] | ["Z"];
export function parsePath(d: string): Seg[] {
  const toks = d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/g) ?? [];
  const out: Seg[] = [];
  let i = 0, cmd = "", x = 0, y = 0, sx = 0, sy = 0, lcx = 0, lcy = 0, lqx = 0, lqy = 0, prev = "";
  const num = () => Number(toks[i++]);
  while (i < toks.length) {
    if (/[a-zA-Z]/.test(toks[i]!)) cmd = toks[i++]!;
    const rel = cmd === cmd.toLowerCase();
    const C = cmd.toUpperCase();
    if (C === "Z") { out.push(["Z"]); x = sx; y = sy; prev = "Z"; continue; }
    if (i >= toks.length) break;
    if (/[a-zA-Z]/.test(toks[i]!)) continue;
    if (C === "M") { x = (rel ? x : 0) + num(); y = (rel ? y : 0) + num(); sx = x; sy = y; out.push(["M", x, y]); cmd = rel ? "l" : "L"; }
    else if (C === "L") { x = (rel ? x : 0) + num(); y = (rel ? y : 0) + num(); out.push(["L", x, y]); }
    else if (C === "H") { x = (rel ? x : 0) + num(); out.push(["L", x, y]); }
    else if (C === "V") { y = (rel ? y : 0) + num(); out.push(["L", x, y]); }
    else if (C === "C" || C === "S") {
      let x1: number, y1: number;
      if (C === "C") { x1 = (rel ? x : 0) + num(); y1 = (rel ? y : 0) + num(); }
      else { const r = /[CS]/.test(prev); x1 = r ? 2 * x - lcx : x; y1 = r ? 2 * y - lcy : y; }
      const x2 = (rel ? x : 0) + num(), y2 = (rel ? y : 0) + num();
      const nx = (rel ? x : 0) + num(), ny = (rel ? y : 0) + num();
      out.push(["C", x1, y1, x2, y2, nx, ny]); lcx = x2; lcy = y2; x = nx; y = ny;
    } else if (C === "Q" || C === "T") {
      let qx: number, qy: number;
      if (C === "Q") { qx = (rel ? x : 0) + num(); qy = (rel ? y : 0) + num(); }
      else { const r = /[QT]/.test(prev); qx = r ? 2 * x - lqx : x; qy = r ? 2 * y - lqy : y; }
      const nx = (rel ? x : 0) + num(), ny = (rel ? y : 0) + num();
      out.push(["C", x + (2 / 3) * (qx - x), y + (2 / 3) * (qy - y), nx + (2 / 3) * (qx - nx), ny + (2 / 3) * (qy - ny), nx, ny]);
      lqx = qx; lqy = qy; x = nx; y = ny;
    } else if (C === "A") { // arcs do not occur in abcjs output; draw a straight line to the end point
      i += 5; x = (rel ? x : 0) + num(); y = (rel ? y : 0) + num(); out.push(["L", x, y]);
    } else i++;
    prev = C;
  }
  return out;
}

// ---------- fonts ----------
// AFM widths (1/1000 em) for ASCII 32..126 of the PDF standard fonts.
const HELV = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
const TIMES = [250,333,408,500,500,833,778,180,333,333,500,564,250,333,250,278,500,500,500,500,500,500,500,500,500,500,278,278,564,564,564,444,921,722,667,667,722,611,556,722,722,333,389,722,611,889,722,722,556,722,667,556,611,722,722,944,722,722,611,333,278,333,469,500,333,444,500,444,500,444,333,500,500,278,278,500,278,778,500,500,500,500,333,389,278,500,500,722,500,500,444,480,200,480,541];
const FONTS = ["Times-Roman", "Times-Bold", "Times-Italic", "Times-BoldItalic", "Helvetica", "Helvetica-Bold", "Helvetica-Oblique", "Helvetica-BoldOblique"];
const CP1252: Record<string, number> = { "€": 128, "‚": 130, "„": 132, "…": 133, "†": 134, "‡": 135, "‰": 137, "Š": 138, "‹": 139, "Œ": 140, "Ž": 142, "‘": 145, "’": 146, "“": 147, "”": 148, "•": 149, "–": 150, "—": 151, "˜": 152, "™": 153, "š": 154, "›": 155, "œ": 156, "ž": 158, "Ÿ": 159 };
const BASE: Record<string, string> = { à: "a", á: "a", â: "a", ã: "a", ä: "a", å: "a", ç: "c", è: "e", é: "e", ê: "e", ë: "e", ì: "i", í: "i", î: "i", ï: "i", ñ: "n", ò: "o", ó: "o", ô: "o", õ: "o", ö: "o", ù: "u", ú: "u", û: "u", ü: "u", ý: "y", ÿ: "y", À: "A", Á: "A", Â: "A", Ä: "A", Ç: "C", È: "E", É: "E", Ê: "E", Ë: "E", Ì: "I", Í: "I", Ò: "O", Ó: "O", Ö: "O", Ù: "U", Ú: "U", Ü: "U", "©": "O", "–": "-", "—": "M", "’": "'", "‘": "'", "“": '"', "”": '"', "•": "-", "…": "m" };

function fontIndex(family: string, weight: string, style: string): number {
  const sans = /helvetica|arial|sans|inter/i.test(family);
  const bold = /bold|[6-9]00/.test(weight);
  const ital = /italic|oblique/.test(style);
  return (sans ? 4 : 0) + (bold ? 1 : 0) + (ital ? 2 : 0);
}
function charWidth(ch: string, font: number): number {
  const table = font >= 4 ? HELV : TIMES;
  const base = BASE[ch] ?? ch;
  const c = base.charCodeAt(0);
  return c >= 32 && c <= 126 ? table[c - 32]! : 556;
}
const ACCIDENTAL = /[♭♯♮]/;
const GLYPH_W = 0.42; // em
function textWidth(s: string, font: number, size: number): number {
  let w = 0;
  for (const ch of s) w += ACCIDENTAL.test(ch) ? GLYPH_W * 1000 : charWidth(ch, font);
  return (w / 1000) * size;
}
function encode(s: string): string {
  let out = "";
  for (const ch of s) {
    const code = CP1252[ch] ?? ch.charCodeAt(0);
    const c = code > 255 ? 63 : code;
    out += c === 40 || c === 41 || c === 92 ? `\\${String.fromCharCode(c)}` : c < 32 || c > 126 ? `\\${c.toString(8).padStart(3, "0")}` : String.fromCharCode(c);
  }
  return out;
}

// ---------- SVG → drawing items ----------
type PathItem = { kind: "path"; segs: Seg[]; fill: boolean; stroke: boolean; width: number; evenodd: boolean; box: [number, number, number, number] };
type TextItem = { kind: "text"; x: number; y: number; size: number; font: number; text: string; box: [number, number, number, number] };
type Item = PathItem | TextItem;
type Section = { items: Item[]; top: number; bottom: number };

const f2 = (n: number) => (Math.abs(n) < 0.005 ? "0" : n.toFixed(2).replace(/\.?0+$/, ""));

function collect(root: SvgNode): { sections: Section[]; width: number } {
  const width = Number(root.attrs.width ?? 0) || Number((root.attrs.viewBox ?? "").split(/\s+/)[2] ?? 750) || 750;
  const sections: Section[] = [];
  const walk = (n: SvgNode, m: M, sec: Section, inherit: Attrs) => {
    if (n.tag === "style" || n.tag === "title" || n.tag === "defs") return;
    const a: Attrs = { ...inherit, ...n.attrs };
    const mm = mul(m, parseTransform(n.attrs.transform));
    if (a.visibility === "hidden" || a.display === "none" || a.opacity === "0") return;
    if (n.tag === "path" || n.tag === "rect" || n.tag === "line" || n.tag === "polygon" || n.tag === "polyline" || n.tag === "ellipse" || n.tag === "circle") {
      let d = n.attrs.d ?? "";
      if (n.tag === "rect") { const x = +(n.attrs.x ?? 0), y = +(n.attrs.y ?? 0), w = +(n.attrs.width ?? 0), h = +(n.attrs.height ?? 0); d = `M${x} ${y}H${x + w}V${y + h}H${x}Z`; }
      if (n.tag === "line") d = `M${n.attrs.x1 ?? 0} ${n.attrs.y1 ?? 0}L${n.attrs.x2 ?? 0} ${n.attrs.y2 ?? 0}`;
      if (n.tag === "polygon" || n.tag === "polyline") d = `M${(n.attrs.points ?? "").trim()}${n.tag === "polygon" ? "Z" : ""}`;
      if (n.tag === "ellipse" || n.tag === "circle") {
        const cx = +(n.attrs.cx ?? 0), cy = +(n.attrs.cy ?? 0), rx = +(n.attrs.rx ?? n.attrs.r ?? 0), ry = +(n.attrs.ry ?? n.attrs.r ?? 0), k = 0.5523;
        d = `M${cx + rx} ${cy}C${cx + rx} ${cy + k * ry} ${cx + k * rx} ${cy + ry} ${cx} ${cy + ry}C${cx - k * rx} ${cy + ry} ${cx - rx} ${cy + k * ry} ${cx - rx} ${cy}C${cx - rx} ${cy - k * ry} ${cx - k * rx} ${cy - ry} ${cx} ${cy - ry}C${cx + k * rx} ${cy - ry} ${cx + rx} ${cy - k * ry} ${cx + rx} ${cy}Z`;
      }
      const fillAttr = a.fill ?? "black";
      const fill = n.tag !== "line" && n.tag !== "polyline" && fillAttr !== "none" && fillAttr !== "transparent" && a["fill-opacity"] !== "0";
      const strokeAttr = a.stroke ?? "none";
      const stroke = strokeAttr !== "none" && strokeAttr !== "transparent" && a["stroke-opacity"] !== "0";
      if (!fill && !stroke) return;
      const segs = parsePath(d).map((s): Seg => {
        if (s[0] === "M" || s[0] === "L") { const [x, y] = ap(mm, s[1], s[2]); return [s[0], x, y]; }
        if (s[0] === "C") { const [a1, b1] = ap(mm, s[1], s[2]); const [a2, b2] = ap(mm, s[3], s[4]); const [a3, b3] = ap(mm, s[5], s[6]); return ["C", a1, b1, a2, b2, a3, b3]; }
        return s;
      });
      if (!segs.length) return;
      const box: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
      for (const s of segs) for (let k = 1; k < s.length; k += 2) {
        const x = s[k] as number, y = s[k + 1] as number;
        box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], y);
      }
      const scaleW = Math.sqrt(Math.abs(mm[0] * mm[3] - mm[1] * mm[2])) || 1;
      sec.items.push({ kind: "path", segs, fill, stroke, width: (Number(a["stroke-width"] ?? 1) || 1) * scaleW, evenodd: a["fill-rule"] === "evenodd", box });
      return;
    }
    if (n.tag === "text") {
      const size = parseFloat(a["font-size"] ?? "16") || 16;
      const font = fontIndex(a["font-family"] ?? "", a["font-weight"] ?? "", a["font-style"] ?? "");
      const anchor = a["text-anchor"] ?? "start";
      let x = Number(n.attrs.x ?? 0), y = Number(n.attrs.y ?? 0);
      const lines: { x: number; y: number; text: string; anchor: string; size: number; font: number }[] = [];
      const pushLine = (lx: number, ly: number, text: string, an: string, sz: number, fi: number) => { if (text.trim()) lines.push({ x: lx, y: ly, text, anchor: an, size: sz, font: fi }); };
      for (const c of n.children) {
        if (typeof c === "string") { pushLine(x, y, c, anchor, size, font); continue; }
        if (c.tag !== "tspan") continue;
        const ca: Attrs = { ...a, ...c.attrs };
        const csz = parseFloat(ca["font-size"] ?? `${size}`) || size;
        if (c.attrs.x !== undefined) x = Number(c.attrs.x);
        if (c.attrs.y !== undefined) y = Number(c.attrs.y);
        const dy = c.attrs.dy;
        if (dy) y += dy.endsWith("em") ? parseFloat(dy) * csz : parseFloat(dy);
        const txt = c.children.map((k) => (typeof k === "string" ? k : k.children.filter((z) => typeof z === "string").join(""))).join("");
        pushLine(x, y, txt, ca["text-anchor"] ?? anchor, csz, fontIndex(ca["font-family"] ?? "", ca["font-weight"] ?? "", ca["font-style"] ?? ""));
      }
      const sc = Math.sqrt(Math.abs(mm[0] * mm[3] - mm[1] * mm[2])) || 1;
      for (const l of lines) {
        const w = textWidth(l.text, l.font, l.size);
        const sx = l.anchor === "middle" ? l.x - w / 2 : l.anchor === "end" ? l.x - w : l.x;
        const [px, py] = ap(mm, sx, l.y);
        sec.items.push({ kind: "text", x: px, y: py, size: l.size * sc, font: l.font, text: l.text, box: [px, py - l.size * sc * 0.8, px + w * sc, py + l.size * sc * 0.25] });
      }
      return;
    }
    for (const c of n.children) if (typeof c !== "string") walk(c, mm, sec, a);
  };
  const rootM = parseTransform(root.attrs.transform);
  const base: Attrs = { fill: "black" };
  for (const c of root.children) {
    if (typeof c === "string") continue;
    if (c.tag === "style" || c.tag === "title" || c.tag === "defs") continue;
    const sec: Section = { items: [], top: Infinity, bottom: -Infinity };
    walk(c, rootM, sec, { ...base, ...(root.attrs.fill ? { fill: root.attrs.fill } : {}), ...(root.attrs.stroke ? { stroke: root.attrs.stroke } : {}) });
    for (const it of sec.items) { sec.top = Math.min(sec.top, it.box[1]); sec.bottom = Math.max(sec.bottom, it.box[3]); }
    if (sec.items.length) sections.push(sec);
  }
  return { sections, width };
}

// vector accidental glyphs in em units (origin at the baseline, y up)
const GLYPHS: Record<string, string> = {
  "♭": "M0.08 0.78L0.13 0.78L0.13 0.27C0.2 0.33 0.29 0.35 0.35 0.31C0.43 0.25 0.4 0.12 0.3 0.05L0.08 -0.1Z M0.13 0.19L0.13 -0.02L0.27 0.08C0.33 0.13 0.33 0.2 0.29 0.23C0.25 0.26 0.18 0.24 0.13 0.19Z",
  "♯": "M0.1 -0.12L0.14 -0.12L0.14 0.78L0.1 0.78Z M0.26 -0.08L0.3 -0.08L0.3 0.82L0.26 0.82Z M0.02 0.14L0.38 0.24L0.38 0.32L0.02 0.22Z M0.02 0.42L0.38 0.52L0.38 0.6L0.02 0.5Z",
  "♮": "M0.08 0.0L0.12 0.0L0.12 0.8L0.08 0.8Z M0.26 -0.2L0.3 -0.2L0.3 0.6L0.26 0.6Z M0.08 0.16L0.3 0.22L0.3 0.32L0.08 0.26Z M0.08 0.4L0.3 0.46L0.3 0.56L0.08 0.5Z",
};

// ---------- PDF ----------
const A4: [number, number] = [595.28, 841.89];
const MARGIN = { left: 42, right: 42, top: 46, bottom: 48 };

type PageLayout = { sections: { sec: Section; y: number }[] };

/** Lays sections (title block, systems) onto pages and returns the content stream of each page. */
function layoutPages(sections: Section[], width: number, opts: { title: string; footer: string; startNewPageAt?: number[] }): string[] {
  const contentW = A4[0] - MARGIN.left - MARGIN.right;
  const s = contentW / width;
  const usableTop = A4[1] - MARGIN.top;
  const usableBottom = MARGIN.bottom + 14;
  const pages: PageLayout[] = [{ sections: [] }];
  let y = usableTop; // PDF y of the next section's top
  const gap = 14;
  sections.forEach((sec, idx) => {
    const h = (sec.bottom - sec.top) * s;
    const forced = opts.startNewPageAt?.includes(idx) && pages[pages.length - 1]!.sections.length;
    if (forced || (y - h < usableBottom && pages[pages.length - 1]!.sections.length)) { pages.push({ sections: [] }); y = usableTop - (pages.length > 1 ? 16 : 0); }
    pages[pages.length - 1]!.sections.push({ sec, y });
    y -= h + gap;
  });
  // spread spare space between systems on full pages (not on the last page of a group)
  pages.forEach((p, pi) => {
    const nextForced = opts.startNewPageAt?.some((i) => pages[pi + 1]?.sections[0]?.sec === sections[i]);
    if (pi === pages.length - 1 || nextForced || p.sections.length < 2) return;
    const last = p.sections[p.sections.length - 1]!;
    const lastBottom = last.y - (last.sec.bottom - last.sec.top) * s;
    const spare = lastBottom - usableBottom;
    const per = Math.min(spare / (p.sections.length - 1), 36);
    if (per > 0) p.sections.forEach((ps, k) => { ps.y -= per * k; });
  });
  const total = pages.length;
  return pages.map((p, pi) => {
    const ops: string[] = ["0.09 0.086 0.17 rg 0.09 0.086 0.17 RG 1 J 1 j"];
    for (const { sec, y: top } of p.sections) {
      const tx = (x: number) => MARGIN.left + x * s;
      const ty = (yy: number) => top - (yy - sec.top) * s;
      for (const it of sec.items) {
        if (it.kind === "path") {
          const d = it.segs.map((g) => {
            if (g[0] === "Z") return "h";
            if (g[0] === "C") return `${f2(tx(g[1]))} ${f2(ty(g[2]))} ${f2(tx(g[3]))} ${f2(ty(g[4]))} ${f2(tx(g[5]))} ${f2(ty(g[6]))} c`;
            return `${f2(tx(g[1]))} ${f2(ty(g[2]))} ${g[0] === "M" ? "m" : "l"}`;
          }).join(" ");
          const paint = it.fill && it.stroke ? (it.evenodd ? "B*" : "B") : it.fill ? (it.evenodd ? "f*" : "f") : "S";
          ops.push(`${it.stroke ? `${f2(Math.max(0.3, it.width * s))} w ` : ""}${d} ${paint}`);
        } else {
          const size = it.size * s;
          let x = tx(it.x);
          const baseY = ty(it.y);
          let run = "";
          const flush = () => { if (run) { ops.push(`BT /F${it.font + 1} ${f2(size)} Tf ${f2(x)} ${f2(baseY)} Td (${encode(run)}) Tj ET`); x += textWidth(run, it.font, size); run = ""; } };
          for (const ch of it.text) {
            if (ACCIDENTAL.test(ch)) {
              flush();
              const g = parsePath(GLYPHS[ch]!);
              const d = g.map((q) => {
                if (q[0] === "Z") return "h";
                if (q[0] === "C") return `${f2(x + q[1] * size)} ${f2(baseY + q[2] * size)} ${f2(x + q[3] * size)} ${f2(baseY + q[4] * size)} ${f2(x + q[5] * size)} ${f2(baseY + q[6] * size)} c`;
                return `${f2(x + q[1] * size)} ${f2(baseY + q[2] * size)} ${q[0] === "M" ? "m" : "l"}`;
              }).join(" ");
              ops.push(`${d} f`);
              x += GLYPH_W * size;
            } else run += ch;
          }
          flush();
        }
      }
    }
    // running header (from page 2), page number and copyright
    const grey = "0.36 0.35 0.41 rg";
    if (pi > 0) ops.push(`${grey} BT /F3 9 Tf ${f2(MARGIN.left)} ${f2(A4[1] - 28)} Td (${encode(opts.title)}) Tj ET`);
    if (total > 1) { const label = `${pi + 1} / ${total}`; ops.push(`${grey} BT /F5 9 Tf ${f2(A4[0] - MARGIN.right - textWidth(label, 4, 9))} ${f2(A4[1] - 28)} Td (${encode(label)}) Tj ET`); }
    ops.push(`${grey} BT /F5 8.5 Tf ${f2((A4[0] - textWidth(opts.footer, 4, 8.5)) / 2)} 26 Td (${encode(opts.footer)}) Tj ET`);
    return ops.join("\n");
  });
}

async function deflate(data: Uint8Array): Promise<Uint8Array | null> {
  try {
    const CS = (globalThis as unknown as { CompressionStream?: new (f: string) => TransformStream<Uint8Array, Uint8Array> }).CompressionStream;
    if (!CS) return null;
    const stream = new Blob([data as BlobPart]).stream().pipeThrough(new CS("deflate"));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  } catch { return null; }
}

/** Builds the PDF file bytes from page content streams. */
export async function buildPdf(pages: string[], meta: { title: string; author: string }): Promise<Uint8Array> {
  const enc = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [];
  let pos = 0;
  const push = (b: Uint8Array | string) => { const u = typeof b === "string" ? latin1(b) : b; chunks.push(u); pos += u.length; };
  const latin1 = (s: string) => { const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i) & 255; return u; };
  const obj = (n: number, body: string | Uint8Array[], ) => {
    offsets[n] = pos;
    push(`${n} 0 obj\n`);
    if (typeof body === "string") push(body); else body.forEach(push);
    push("\nendobj\n");
  };
  void enc;
  push("%PDF-1.4\n%âãÏÓ\n");
  const nFonts = FONTS.length;
  const fontBase = 3; // objects 3.. hold the fonts
  const pageBase = fontBase + nFonts;
  const info = pageBase + pages.length * 2;
  obj(1, "<< /Type /Catalog /Pages 2 0 R >>");
  obj(2, `<< /Type /Pages /Kids [${pages.map((_, i) => `${pageBase + i * 2} 0 R`).join(" ")}] /Count ${pages.length} >>`);
  FONTS.forEach((f, i) => obj(fontBase + i, `<< /Type /Font /Subtype /Type1 /BaseFont /${f} /Encoding /WinAnsiEncoding >>`));
  const fontRes = FONTS.map((_, i) => `/F${i + 1} ${fontBase + i} 0 R`).join(" ");
  for (let i = 0; i < pages.length; i++) {
    const pn = pageBase + i * 2;
    obj(pn, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A4[0]} ${A4[1]}] /Resources << /Font << ${fontRes} >> >> /Contents ${pn + 1} 0 R >>`);
    const raw = latin1(pages[i]!);
    const z = await deflate(raw);
    const data = z ?? raw;
    obj(pn + 1, [latin1(`<< /Length ${data.length}${z ? " /Filter /FlateDecode" : ""} >>\nstream\n`), data, latin1("\nendstream")]);
  }
  const pdfStr = (s: string) => `(${encode(s)})`;
  obj(info, `<< /Title ${pdfStr(meta.title)} /Author ${pdfStr(meta.author)} /Creator (DriniArranges) /Producer (DriniArranges) >>`);
  const xref = pos;
  const n = info + 1;
  let x = `xref\n0 ${n}\n0000000000 65535 f \n`;
  for (let i = 1; i < n; i++) x += `${String(offsets[i] ?? 0).padStart(10, "0")} 00000 n \n`;
  push(x);
  push(`trailer\n<< /Size ${n} /Root 1 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  const out = new Uint8Array(pos);
  let o = 0;
  for (const c of chunks) { out.set(c, o); o += c.length; }
  return out;
}

/** One or more engraved scores (each an abcjs SVG tree) → PDF bytes. Each score after the first starts a new page. */
export async function svgScoresToPdf(scores: SvgNode[], meta: { title: string; footer: string; author?: string }): Promise<Uint8Array> {
  const all: Section[] = [];
  const starts: number[] = [];
  let width = 750;
  for (const root of scores) {
    const c = collect(root);
    width = c.width;
    starts.push(all.length);
    all.push(...c.sections);
  }
  const pages = layoutPages(all, width, { title: meta.title, footer: meta.footer, startNewPageAt: starts.slice(1) });
  return buildPdf(pages, { title: meta.title, author: meta.author ?? "DriniArranges" });
}
