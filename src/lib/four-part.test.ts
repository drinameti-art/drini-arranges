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
