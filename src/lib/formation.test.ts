import { describe, expect, it } from "vitest";
import { asksFormationChange, changesFormation } from "./formation";

const duo = `X:1\nT:t\nM:4/4\nL:1/4\nK:C\nV:V1 clef=treble name="Violin"\nV:V2 clef=bass name="Cello"\n[V:V1] c4 |]\n[V:V2] C,4 |]\n`;

describe("formation lock", () => {
  it("refuses requests to change the ensemble or the instruments", () => {
    expect(asksFormationChange("Make it for string quartet", duo)).toBe(true);
    expect(asksFormationChange("add a flute on top", duo)).toBe(true);
    expect(asksFormationChange("remove the cello", duo)).toBe(true);
    expect(asksFormationChange("replace the violin with a clarinet", duo)).toBe(true);
    expect(asksFormationChange("Bëje për piano", duo)).toBe(true);
    expect(asksFormationChange("shto bateri", duo)).toBe(true);
  });
  it("allows ordinary musical changes, including between existing parts", () => {
    expect(asksFormationChange("Give the melody to the cello", duo)).toBe(false);
    expect(asksFormationChange("Add dynamics and slurs", duo)).toBe(false);
    expect(asksFormationChange("Make it 8 bars longer", duo)).toBe(false);
    expect(asksFormationChange("Richer harmony with sevenths", duo)).toBe(false);
    expect(asksFormationChange("Simplify the violin part in bar 3", duo)).toBe(false);
  });
  it("spots an answer that adds or swaps parts", () => {
    expect(changesFormation(duo, `[V:V2] D,4 |]`)).toBe(false);
    expect(changesFormation(duo, `[V:V3] c4 |]`)).toBe(true);
    expect(changesFormation(duo, duo.replace('name="Cello"', 'name="Bassoon"'))).toBe(true);
    expect(changesFormation(duo, duo)).toBe(false);
  });
});
