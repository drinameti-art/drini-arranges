import { describe, expect, it } from "vitest";
import abcjs from "abcjs";
import { abcToMusicXml } from "./musicxml";

const carol = `X:1\nT:Carol\nT:For piano and strings\nC:Trad.\nC:arr. DriniArranges\nM:3/4\nL:1/8\nQ:1/4=96\nK:Gm\n%%score [V1 V2] {RH LH}\nV:V1 clef=treble name="Violin 1"\nV:V2 clef=treble name="Clarinet in Bb"\nV:RH clef=treble name="Piano"\nV:LH clef=bass\n[V:V1] !mf! "^dolce" (B2 A>B) !crescendo(! G2 |: {A}B4 !crescendo)! !trill!c2 |1 !fermata!d6 :|2 (3ded c2 B2 |]\nw: Sing- ing all the day long so- ong\n[V:V2] z6 |: !p! .c2 !accent!d2 !tenuto!e2 |1 d6 :|2 d6 |]\n[V:RH] !mp! "Gm"[GBd]6 |: "D7/F#"[^FAc]6 |1 "Gm"[GBd]6 :|2 "Bbmaj7"[DFA]6 |]\n[V:LH] G,,6- |: G,,6 |1 D,6 :|2 D,6 |]\n`;

describe("abcToMusicXml", () => {
  const xml = abcToMusicXml(abcjs, carol, "Carol");
  it("keeps credits, tempo and the copyright", () => {
    expect(xml).toContain("<work-title>Carol</work-title>");
    expect(xml).toContain("<movement-title>For piano and strings</movement-title>");
    expect(xml).toContain('<creator type="composer">Trad.</creator>');
    expect(xml).toContain('<creator type="arranger">arr. DriniArranges</creator>');
    expect(xml).toContain("<per-minute>96</per-minute>");
    expect(xml).toContain("<rights>© DriniArranges</rights>");
  });
  it("makes the piano one part with two staves and writes the clarinet at written pitch", () => {
    expect(xml.match(/<score-part /g)?.length).toBe(3);
    expect(xml).toContain("<staves>2</staves>");
    expect(xml).toContain("<transpose><diatonic>-1</diatonic><chromatic>-2</chromatic></transpose>");
  });
  it("carries marks, chord symbols, lyrics and repeats", () => {
    for (const s of ["<dynamics><mf/></dynamics>", '<wedge type="crescendo"/>', "<trill-mark/>", "<fermata", "<staccato/>", "<accent/>", "<tenuto/>",
      '<slur type="start"', "<grace", '<kind text="7">dominant</kind>', "<bass-step>F</bass-step>", '<kind text="maj7">major-seventh</kind>',
      "<syllabic>begin</syllabic><text>Sing</text>", '<repeat direction="forward"/>', '<repeat direction="backward"/>', '<ending number="2" type="start">',
      "<actual-notes>3</actual-notes>", '<beam number="1">begin</beam>', "<words font-style=\"italic\">dolce</words>"]) expect(xml).toContain(s);
  });
  it("writes drums as unpitched percussion with x heads for cymbals", () => {
    const drums = abcToMusicXml(abcjs, `X:1\nT:Beat\nM:4/4\nL:1/8\nK:G\nV:Dr clef=perc name="Drums"\n[V:Dr] !mp! [gF]g [gc]g [gF]g [gc]g |]\n`, "Beat");
    expect(drums).toContain("<sign>percussion</sign>");
    expect(drums).toContain("<midi-unpitched>43</midi-unpitched>"); // closed hi-hat (GM 42)
    expect(drums).toContain("<midi-unpitched>37</midi-unpitched>"); // bass drum (GM 36)
    expect(drums).toContain("<notehead>x</notehead>");
    expect(drums).toContain("<fifths>0</fifths>");
  });
});
