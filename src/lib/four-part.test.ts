import { describe, expect, it } from "vitest";
import { checkAbc } from "./abc-check";

const head = `X:1\nT:t\nM:4/4\nL:1/4\nQ:1/4=72\nK:C\n%%score [S A T B]\nV:S clef=treble name="Soprano"\nV:A clef=treble name="Alto"\nV:T clef=treble-8 name="Tenor"\nV:B clef=bass name="Bass"\n`;
// I – IV – V – I, textbook voicing
const good = head + `[V:S] !mf! e f d !fermata!e |]\n[V:A] c c B !fermata!c |]\n[V:T] G A G !fermata!G |]\n[V:B] C F, G, !fermata!C |]\n`;
const labels = async (abc: string) => (await checkAbc(abc)).checks.map((c) => `${c.ok ? "ok" : "x"} ${c.label}`);

describe("four-part rules", () => {
  it("passes a correct I–IV–V–I", async () => {
    const l = await labels(good);
    expect(l).toContain("ok Four-part rules");
    expect(l).toContain("ok No parallel 5ths / 8ves");
  });
  it("finds a hidden octave between soprano and bass", async () => {
    // the soprano leaps up a sixth (E4–C5) while the bass rises G3–C4: from a sixth into an octave
    const abc = head + `[V:S] !mf! E c d !fermata!c |]\n[V:A] C E F !fermata!E |]\n[V:T] G, G, B, !fermata!C |]\n[V:B] G, C G, !fermata!C, |]\n`;
    const r = await checkAbc(abc);
    expect(r.problems.join(" ")).toMatch(/Hidden (octave|fifth) between Soprano and Bass/);
  });
  it("finds a doubled leading tone and a tritone leap", async () => {
    const abc = head + `[V:S] !mf! e f B !fermata!c |]\n[V:A] c c B !fermata!G |]\n[V:T] G A D !fermata!E |]\n[V:B] C F, G, !fermata!C, |]\n`;
    const p = (await checkAbc(abc)).problems.join(" ");
    expect(p).toMatch(/Doubled leading tone in bar 1/);
    expect(p).toMatch(/Soprano leaps a tritone/);
  });
  it("finds overlapping voices", async () => {
    const abc = head + `[V:S] !mf! e e d !fermata!e |]\n[V:A] c f B !fermata!c |]\n[V:T] G A G !fermata!G |]\n[V:B] C F, G, !fermata!C |]\n`;
    expect((await checkAbc(abc)).problems.join(" ")).toMatch(/overlap/);
  });
});

describe("half-step clashes", () => {
  const h = `X:1\nT:t\nM:4/4\nL:1/4\nK:C\n%%score [V1 V2 Va] {RH LH}\nV:V1 clef=treble name="Violina I"\nV:V2 clef=treble name="Violina II"\nV:Va clef=alto name="Viola"\nV:RH clef=treble name="Piano RH"\nV:LH clef=bass name="Piano LH"\n`;
  const ok = h + `[V:V1] !mf! e2 d2 | !fermata!c4 |]\n[V:V2] !mf! c2 B,2 | !fermata!G,4 |]\n[V:Va] !mf! G,2 G,2 | !fermata!E,4 |]\n[V:RH] !mp! z4 | !fermata!z4 |]\n[V:LH] !mp! C,2 G,,2 | !fermata!C,4 |]\n`;
  it("passes clean string writing", async () => {
    expect((await checkAbc(ok)).checks.some((c) => c.ok && c.label === "No half-step clashes")).toBe(true);
  });
  it("finds a held viola note rubbing against the melody", async () => {
    const bad = ok.replace("[V:Va] !mf! G,2 G,2", "[V:Va] !mf! B,2 G,2");
    const r = await checkAbc(bad);
    expect(r.checks.some((c) => !c.ok && c.label === "Half-step clash in bar 1")).toBe(true);
    expect(r.problems.join(" ")).toMatch(/Half-step clash between Violina II|Half-step clash between Violina I and Viola/);
  });
  it("leaves jazz colour chords alone", async () => {
    const jazz = ok.replace("[V:Va] !mf! G,2 G,2", '[V:Va] !mf! "Cmaj9"B,2 G,2');
    expect((await checkAbc(jazz)).checks.some((c) => /half-step/i.test(c.label))).toBe(false);
  });
});
