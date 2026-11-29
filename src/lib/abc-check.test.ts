import { describe, expect, it } from "vitest";
import { checkAbc } from "./abc-check";

const ok = `X:1\nM:4/4\nL:1/4\nK:G\n%%score {P S}\nV:P clef=treble name="Primo"\nV:S clef=bass name="Secondo"\n[V:P] G A B d | c B A G | G4 |]\n[V:S] G,2 D,2 | G,2 D,2 | G,4 |]\n`;

describe("checkAbc", () => {
  it("passes a score where every bar fills 4/4 and voices align", async () => {
    const r = await checkAbc(ok);
    expect(r.problems).toEqual([]);
  });
  it("flags a middle bar that is one beat short", async () => {
    const r = await checkAbc(ok.replace("c B A G |", "c B A |"));
    expect(r.problems.join(" ")).toMatch(/don't add up/);
  });
  it("flags voices with different bar counts", async () => {
    const r = await checkAbc(ok.replace("G,2 D,2 | G,4 |]", "G,4 |]"));
    expect(r.problems.join(" ")).toMatch(/different bar counts/);
  });
  it("flags a violin note below G3", async () => {
    const v = `X:1\nM:4/4\nL:1/4\nK:C\nV:1 clef=treble name="Violin"\n[V:1] C, D E F | C4 |]\n`;
    const r = await checkAbc(v);
    expect(r.problems.join(" ")).toMatch(/Violin goes outside G3–A6/);
  });
  it("flags a violin line floating above the staff", async () => {
    const v = `X:1\nM:4/4\nL:1/4\nK:C\nV:1 clef=treble name="Violin 1"\n[V:1] c' d' e' f' | g'4 |]\n`;
    const r = await checkAbc(v);
    expect(r.problems.join(" ")).toMatch(/Violin 1 goes beyond the staff/);
  });
  it("lets piano use two ledger lines", async () => {
    const v = `X:1\nM:4/4\nL:1/4\nK:C\nV:1 clef=treble name="Piano RH"\n[V:1] a b c' d' | c'4 |]\n`;
    const r = await checkAbc(v);
    expect(r.problems.join(" ")).not.toMatch(/beyond the staff/);
  });
});

describe("drum parts", () => {
  it("does not count a drum staff in ranges, staff or voice-leading checks", async () => {
    const abc = `X:1\nM:4/4\nL:1/8\nK:C\n%%score [G Dr]\nV:G clef=treble name="Guitar"\nV:Dr clef=perc name="Drums"\n[V:G] !mf! c2 e2 g2 e2 | !fermata!c8 |]\n[V:Dr] !mp! [gF]g [gc]g [gF]g [gc]g | !fermata![aF]8 |]\n`;
    const r = await checkAbc(abc);
    expect(r.problems).toEqual([]);
  });
});

describe("starting dynamic", () => {
  it("accepts a dynamic at a part's entry after rests", async () => {
    const abc = `X:1\nM:4/4\nL:1/4\nK:G\n%%score {RH LH}\nV:RH clef=treble name="Piano RH"\nV:LH clef=bass name="Piano LH"\n[V:RH] z4 | !mf! G A B d | !fermata!G4 |]\n[V:LH] !mp! G,4 | G,4 | !fermata!G,4 |]\n`;
    const r = await checkAbc(abc);
    expect(r.checks.some((c) => /No starting dynamic/.test(c.label))).toBe(false);
  });
});
