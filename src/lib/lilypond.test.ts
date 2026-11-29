import { describe, expect, it } from "vitest";
import abcjs from "abcjs";
import { abcToLilypond } from "./lilypond";

const carol = `X:1\nT:Carol\nT:For piano and strings\nC:Trad.\nC:arr. DriniArranges\nM:3/4\nL:1/8\nQ:1/4=96\nK:Gm\n%%score [V1 V2] {RH LH}\nV:V1 clef=treble name="Violin 1"\nV:V2 clef=treble name="Clarinet in Bb"\nV:RH clef=treble name="Piano"\nV:LH clef=bass\n[V:V1] !mf! "^dolce" (B2 A>B) !crescendo(! G2 |: {A}B4 !crescendo)! !trill!c2 |1 !fermata!d6 :|2 (3ded c2 B2 |]\nw: Sing- ing all the day long so- ong\n[V:V2] z6 |: !p! .c2 !accent!d2 !tenuto!e2 |1 d6 :|2 d6 |]\n[V:RH] !mp! "Gm"[GBd]6 |: "D7/F#"[^FAc]6 |1 "Gm"[GBd]6 :|2 "Bbmaj7"[DFA]6 |]\n[V:LH] G,,6- |: G,,6 |1 D,6 :|2 D,6 |]\n`;

describe("abcToLilypond", () => {
  const ly = abcToLilypond(abcjs, [{ abc: carol }], { copyright: "© DriniArranges" });
  it("writes the header, page layout and copyright", () => {
    expect(ly).toContain('\\version "2.24.0"');
    expect(ly).toContain('title = "Carol"');
    expect(ly).toContain('arranger = "arr. DriniArranges"');
    expect(ly).toContain('copyright = "© DriniArranges"');
    expect(ly).toContain('#(set-paper-size "a4")');
  });
  it("groups strings in a StaffGroup and the piano in a PianoStaff, clarinet at written pitch", () => {
    expect(ly).toContain("\\new StaffGroup");
    expect(ly).toContain('\\new PianoStaff \\with { instrumentName = "Piano"');
    expect(ly).toContain("\\transposition bes \\transpose bes c'");
  });
  it("carries notes and marks", () => {
    for (const s of ["\\key g \\minor", "\\time 3/4", "\\tempo 4 = 96", "bes'4\\mf", "\\<", "\\!", "\\trill", "\\fermata", "\\grace { a'8 }", "\\tuplet 3/2 {", "-.", "->", "--", "g,2.~",
      "<g' bes' d''>2.", '"Sing" -- "ing"', "(volta \"1.\")", "end-repeat", "start-repeat", "\\sharp", "\\flat", '\\bar "|."']) expect(ly).toContain(s);
  });
  it("writes drums on a DrumStaff in drum mode", () => {
    const d = abcToLilypond(abcjs, [{ abc: `X:1\nT:Beat\nM:4/4\nL:1/8\nK:G\nV:Dr clef=perc name="Drums"\n[V:Dr] !mp! [gF]g [gc]g [gF]g [gc]g |]\n` }], { copyright: "©" });
    expect(d).toContain("\\new DrumStaff");
    expect(d).toContain("<hhc bd>8\\mp hhc8 <hhc sn>8");
  });
});
