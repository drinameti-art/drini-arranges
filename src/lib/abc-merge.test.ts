import { describe, expect, it } from "vitest";
import { mergeVoices, resolveRevision } from "./abc-merge";

const old = `X:1\nT:t\nM:4/4\nL:1/8\nK:C\n%%score [V1 V2]\nV:V1 clef=treble name="Violin"\nV:V2 clef=bass name="Cello"\n[V:V1] c8 | d8 |\n[V:V2] C,8 | D,8 |\n[V:V1] e8 | f8 |]\n[V:V2] E,8 | F,8 |]\n`;

describe("mergeVoices", () => {
  it("replaces only the returned voice, line by line", () => {
    const m = mergeVoices(old, `[V:V2] G,8 | A,8 |\n[V:V2] B,8 | C8 |]`)!;
    expect(m).toContain("[V:V1] c8 | d8 |\n[V:V2] G,8 | A,8 |\n[V:V1] e8 | f8 |]\n[V:V2] B,8 | C8 |]");
  });
  it("updates a changed voice definition", () => {
    const m = mergeVoices(old, `V:V2 clef=bass name="Double bass"\n[V:V2] G,8 | A,8 |\n[V:V2] B,8 | C8 |]`)!;
    expect(m).toContain('name="Double bass"');
    expect(m).not.toContain('name="Cello"');
  });
  it("refuses a voice the score does not have", () => {
    expect(mergeVoices(old, `[V:X] c8 |`)).toBeNull();
  });
});

describe("resolveRevision", () => {
  it("keeps a full score as it is", () => {
    const full = old.replace("c8", "g8");
    expect(resolveRevision(old, full)).toEqual({ abc: full, partial: false });
  });
  it("merges a part-only result", () => {
    expect(resolveRevision(old, `[V:V1] g8 | a8 |\n[V:V1] b8 | c'8 |]`).partial).toBe(true);
  });
});
