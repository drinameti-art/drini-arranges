import { describe, expect, it } from "vitest";
import { checkAbc } from "./abc-check";
import { levelOf, levelRules } from "./levels";

const head = (k = "G", m = "4/4", q = "Q:1/4=80") => `X:1\nT:t\nM:${m}\nL:1/8\n${q}\nK:${k}\n%%score {RH LH}\nV:RH clef=treble name="Piano RH"\nV:LH clef=bass name="Piano LH"\n`;
const easy = head() + `[V:RH] !mf! G2 A2 B2 c2 | d4 B4 | c2 B2 A2 G2 | !fermata!G8 |]\n[V:LH] G,8 | G,8 | D,8 | !fermata!G,8 |]\n`;
const lv = (r: { problems: string[] }) => r.problems.filter((p) => p.startsWith("Level")).join(" ");

describe("levels", () => {
  it("reads the level in English and Albanian", () => {
    expect(levelOf("Easy")).toBe("easy");
    expect(levelOf("Mesatar")).toBe("intermediate");
    expect(levelOf("Advanced")).toBe("advanced");
    expect(levelRules("Easy")).toMatch(/grades 1–2/);
    expect(levelRules("Easy")).not.toMatch(/grade 6/);
  });
  it("passes a simple piece at Easy", async () => {
    const r = await checkAbc(easy, "Easy");
    expect(lv(r)).toBe("");
    expect(r.checks.some((c) => c.ok && c.label === "Fits Easy level")).toBe(true);
  });
  it("flags sixteenths, triplets, big chords and a busy key at Easy", async () => {
    expect(lv(await checkAbc(easy.replace("d4 B4", "d/c/B/A/ c2 B4"), "Easy"))).toMatch(/shorter than an eighth/);
    expect(lv(await checkAbc(easy.replace("d4 B4", "(3dcB c2 B4"), "Easy"))).toMatch(/tuplets/);
    expect(lv(await checkAbc(easy.replace("[V:LH] G,8", "[V:LH] [G,B,DG]8"), "Easy"))).toMatch(/chords of 4 notes/);
    expect(lv(await checkAbc(easy.replace("K:G", "K:E"), "Easy"))).toMatch(/4 sharps/);
    expect(lv(await checkAbc(easy.replace("Q:1/4=80", "Q:1/4=140"), "Easy"))).toMatch(/too fast/);
    expect(lv(await checkAbc(easy.replace("d4 B4", "d4 g'4"), "Easy"))).toMatch(/leap/);
  });
  it("allows the same things at Intermediate and Advanced where they belong", async () => {
    const busier = easy.replace("d4 B4", "d/c/B/A/ (3BAG A2 B2");
    expect(lv(await checkAbc(busier, "Intermediate"))).toBe("");
    expect(lv(await checkAbc(easy.replace("K:G", "K:E"), "Intermediate"))).toMatch(/4 sharps/);
    expect(lv(await checkAbc(easy.replace("K:G", "K:E").replace("M:4/4", "M:7/8"), "Advanced"))).toBe("");
  });
  it("checks nothing when no level is given", async () => {
    expect(lv(await checkAbc(easy.replace("d4 B4", "d/c/B/A/ c2 B4")))).toBe("");
  });
});
