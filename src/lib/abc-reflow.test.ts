import { describe, expect, it } from "vitest";
import { reflowAbc, splitBars } from "./abc-reflow";
import { checkAbc } from "./abc-check";

describe("splitBars", () => {
  it("splits on every kind of bar line and keeps chords, decorations and fields", () => {
    expect(splitBars(`|: "C"!mf! c2 [CEG]2 | [K:G] d4 :|2 e4 || f4 |]`)).toEqual([`|: "C"!mf! c2 [CEG]2 |`, `[K:G] d4 :|2`, `e4 ||`, `f4 |]`]);
  });
});

describe("reflowAbc", () => {
  const head = `X:1\nT:t\nM:4/4\nL:1/4\nK:C\n%%score {RH LH}\nV:RH clef=treble name="Piano RH"\nV:LH clef=bass name="Piano LH"\n`;
  const long = head + `[V:RH] !mf! c4 | d4 | e4 | f4 | g4 | a4 |\n[V:LH] C,4 | D,4 | E,4 | F,4 | G,4 | A,4 |\n[V:RH] b4 | c'4 | d'4 | !fermata!c'4 |]\n[V:LH] B,4 | C4 | D4 | !fermata!C4 |]\n`;
  it("puts four bars on each line and keeps every bar", async () => {
    const r = reflowAbc(long);
    const rh = r.split("\n").filter((l) => l.startsWith("[V:RH]"));
    expect(rh).toHaveLength(3);
    expect(rh[0]).toBe("[V:RH] !mf! c4 | d4 | e4 | f4 |");
    expect(rh[2]).toBe("[V:RH] d'4 | !fermata!c'4 |]");
    const before = await checkAbc(long), after = await checkAbc(r);
    expect(after.problems).toEqual(before.problems);
  });
  it("leaves scores with lyrics alone", () => {
    const withWords = `X:1\nM:4/4\nL:1/4\nK:C\nc d e f | g4 |]\nw: la la la la la\n`;
    expect(reflowAbc(withWords)).toBe(withWords);
  });
  it("works for a single line of music without voices", () => {
    const one = `X:1\nM:3/4\nL:1/4\nK:G\nG A B | c B A | G2 z | D E F | !fermata!G3 |]\n`;
    expect(reflowAbc(one).split("\n").slice(-2)).toEqual(["G A B | c B A | G2 z | D E F |", "!fermata!G3 |]"]);
  });
});

describe("excerptAbc", () => {
  it("keeps the first bars of every part and ends with a final bar line", async () => {
    const { excerptAbc } = await import("./abc-reflow");
    const src = `X:1\nT:Song\nC:Drin\nM:4/4\nL:1/4\nK:C\nV:A name="Violin"\nV:B name="Cello"\n[V:A] c4 | d4 | e4 |\n[V:B] C,4 | D,4 | E,4 |\n[V:A] f4 | g4 |]\n[V:B] F,4 | G,4 |]\nw: la la\n`;
    const ex = excerptAbc(src, 2)!;
    expect(ex).not.toContain("T:Song");
    expect(ex).toContain("[V:A] c4 | d4 |]");
    expect(ex).toContain("[V:B] C,4 | D,4 |]");
  });
});
