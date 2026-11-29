import { describe, expect, it } from "vitest";
import { autoFix, shiftOctave } from "./abc-autofix";
import { checkAbc } from "./abc-check";

const duo = `X:1\nT:t\nM:4/4\nL:1/8\nK:C\n%%score [V1 V2]\nV:V1 clef=treble name="Violin 1"\nV:V2 clef=bass name="Cello"\n[V:V1] !mf! c2 d2 e2 f2 | g4 f2 | e2 d2 c4 | B8 | !fermata!c8 |]\n[V:V2] !mf! C2 E2 G2 c2 | B4 G4 | c4 e4 | g8 |]\n`;

describe("shiftOctave", () => {
  it("moves notes and keeps chord symbols, decorations and fields", () => {
    expect(shiftOctave(`"C"c2 !p!E, [K:G] g'`, -1)).toBe(`"C"C2 !p!E,, [K:G] g`);
    expect(shiftOctave("B, C c", 1)).toBe("B c c'");
  });
});

describe("autoFix", () => {
  it("fills short bars, pads short voices, moves a part onto its staff and adds the fermata", async () => {
    const before = await checkAbc(duo);
    expect(before.problems.length).toBeGreaterThan(2);
    const r = await autoFix(duo);
    expect(r.fixes.join(" ")).toMatch(/short bar/);
    expect(r.fixes.join(" ")).toMatch(/moved down an octave/);
    const after = await checkAbc(r.abc);
    expect(after.problems.filter((p) => /bars don't add up|different bar counts|Range/.test(p))).toEqual([]);
    expect(r.abc).toMatch(/!fermata!z8 \|\]/);
  });
  it("leaves a correct score alone", async () => {
    const ok = `X:1\nM:4/4\nL:1/4\nK:G\nV:1 clef=treble name="Flute"\n[V:1] !mp! G A B d | !fermata!G4 |]\n`;
    expect((await autoFix(ok)).abc).toBe(ok);
  });
  it("adds a starting dynamic when a part has none", async () => {
    const r = await autoFix(`X:1\nM:4/4\nL:1/4\nK:G\nV:1 clef=treble name="Flute"\n[V:1] G A B d | !fermata!G4 |]\n`);
    expect(r.abc).toMatch(/\[V:1\] !mf!G/);
  });
});

describe("autoFix combined", () => {
  it("moves a part and adds its dynamic and fermata without garbling notes", async () => {
    const r = await autoFix(`X:1\nM:3/4\nL:1/4\nK:G\nV:1 clef=treble name="Flute"\n[V:1] g' a' b' | c'' d'' e'' | d''3 |]\n`);
    expect(r.abc).toContain("[V:1] !mf!G A B | c d e | !fermata!d3 |]");
  });
});

describe("autoFix swing marking", () => {
  it("keeps Swing once, in the tempo line", async () => {
    const r = await autoFix(`X:1\nM:4/4\nL:1/8\nQ:"Swing" 1/4=132\nK:A\nV:1 clef=treble name="Piano RH"\n[V:1] "^Swing""Amaj9" !mf! c2 B2 A4 | !fermata!A8 |]\n`);
    expect(r.abc).not.toMatch(/\^Swing/);
    expect(r.abc).toMatch(/Q:"Swing"/);
  });
});
