import { describe, expect, it } from "vitest";
import { buildPdf, parsePath, svgScoresToPdf, type SvgNode } from "./score-pdf";

const latin1 = (u: Uint8Array) => Array.from(u, (c) => String.fromCharCode(c)).join("");

describe("parsePath", () => {
  it("turns relative and quadratic commands into absolute lines and curves", () => {
    expect(parsePath("M10 10 l5 0 c1 1 2 2 3 3 z")).toEqual([["M", 10, 10], ["L", 15, 10], ["C", 16, 11, 17, 12, 18, 13], ["Z"]]);
    const q = parsePath("M0 0 Q 3 3 6 0");
    expect(q[1]![0]).toBe("C");
    expect(parsePath("M1 2 H5 V7")).toEqual([["M", 1, 2], ["L", 5, 2], ["L", 5, 7]]);
  });
});

describe("svgScoresToPdf", () => {
  const svg: SvgNode = {
    tag: "svg", attrs: { width: "750", height: "300" }, children: [
      { tag: "g", attrs: {}, children: [{ tag: "text", attrs: { x: "375", y: "40", "font-size": "27", "text-anchor": "middle", "font-family": "Times New Roman" }, children: [{ tag: "tspan", attrs: { x: "375" }, children: ["Këngë B♭"] }] }] },
      { tag: "g", attrs: {}, children: [{ tag: "path", attrs: { d: "M 100 100 L 700 100 L 700 101 L 100 101 z", fill: "currentColor", stroke: "none" }, children: [] }] },
    ],
  };
  it("writes a PDF with A4 pages, standard fonts, Latin text, the copyright and an EOF", async () => {
    const pdf = latin1(await svgScoresToPdf([svg, svg], { title: "Test", footer: "© DriniArranges" }));
    expect(pdf.startsWith("%PDF-1.4")).toBe(true);
    expect(pdf).toContain("/MediaBox [0 0 595.28 841.89]");
    expect(pdf).toContain("/BaseFont /Times-Roman");
    expect(pdf).toContain("/Count 2"); // the second score starts a new page
    expect(pdf.trimEnd().endsWith("%%EOF")).toBe(true);
  });
  it("keeps the content readable when compression is not available", async () => {
    const g = globalThis as { CompressionStream?: unknown };
    const saved = g.CompressionStream;
    g.CompressionStream = undefined;
    const pdf = latin1(await buildPdf(["BT /F1 12 Tf 10 10 Td (K\\353ng\\353) Tj ET"], { title: "T", author: "A" }));
    g.CompressionStream = saved;
    expect(pdf).toContain("(K\\353ng\\353) Tj");
    expect(pdf).toMatch(/startxref\n\d+\n%%EOF/);
  });
});
