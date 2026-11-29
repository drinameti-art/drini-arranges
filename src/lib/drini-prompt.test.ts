import { describe, expect, it } from "vitest";
import { styleFor, wantsDrums } from "./drini-prompt";
import { DRINI_STYLE } from "./drini-style";

describe("styleFor", () => {
  it("always keeps the core rules and drops unrelated sections", () => {
    const p = styleFor({ ensemble: "Solo piano", style: "Lyrical", level: "Easy", text: "a lullaby" });
    for (const n of [1, 2, 3, 4, 7, 8, 11]) expect(p).toMatch(new RegExp(`^${n}\\. `, "m"));
    expect(p).not.toMatch(/^13\. /m);
    expect(p.length).toBeLessThan(DRINI_STYLE.length * 0.7);
  });
  it("adds the drum grooves for a band and the jazz guide for jazz", () => {
    const p = styleFor({ ensemble: "Jazz trio (piano, double bass, drums)", style: "Jazz", level: "Advanced", text: "swing" });
    expect(p).toMatch(/^13\. /m);
    expect(p).toMatch(/^Jazz and swing/m);
  });
  it("reads instruments and drums from the score in a revision", () => {
    const abc = `X:1\nK:C\nV:P name="Piano"\nV:Dr clef=perc name="Drums"\n[V:P] C4 |]\n[V:Dr] [gF]4 |]\n`;
    expect(wantsDrums({ abc, text: "make it softer" })).toBe(true);
    expect(styleFor({ abc, text: "make it softer" })).toMatch(/^13\. /m);
  });
});

describe("own examples", () => {
  it("picks Drin's flute and piano pieces for a flute request", async () => {
    const { ownExamples } = await import("./drini-prompt");
    const ids = ownExamples({ ensemble: "Flute + piano", style: "Lyrical", level: "Intermediate" }).map((e) => e.id);
    expect(ids).toEqual(["muse", "eksperienca"]);
  });
  it("picks a solo piano piece at the right level and skips jazz", async () => {
    const { ownExamples } = await import("./drini-prompt");
    expect(ownExamples({ ensemble: "Solo piano", style: "Lyrical", level: "Easy" })[0]?.id).toBe("time");
    expect(ownExamples({ ensemble: "Solo piano", style: "Jazz" }, true)).toEqual([]);
  });
  it("every excerpt parses with lined-up parts", async () => {
    const { OWN_EXAMPLES } = await import("./drini-examples");
    const { checkAbc } = await import("./abc-check");
    for (const e of OWN_EXAMPLES) {
      const r = await checkAbc(e.abc);
      expect(r.problems.filter((p) => /parse|add up|bar counts/.test(p))).toEqual([]);
    }
  });
});
