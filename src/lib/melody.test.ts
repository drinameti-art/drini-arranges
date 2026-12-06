import { describe, expect, it } from "vitest";
import { analyseMelody, melodyAbc, rebuildMelody } from "./melody";

/** Synthesise a hummed line: harmonics, slight vibrato, short gaps and a little noise. */
function hum(notes: [midi: number, beats: number][], bpm: number, sr = 44100, noise = 0.01) {
  const q = 60 / bpm;
  const total = notes.reduce((s, [, b]) => s + b, 0) * q + 0.5;
  const x = new Float32Array(Math.ceil(total * sr));
  let t0 = 0.25;
  for (const [midi, beats] of notes) {
    const f = 440 * 2 ** ((midi - 69) / 12);
    const d = beats * q - 0.05;
    let ph = 0;
    for (let i = 0; i < d * sr; i++) {
      const t = i / sr;
      ph += (2 * Math.PI * f * (1 + 0.004 * Math.sin(2 * Math.PI * 5.5 * t))) / sr;
      const env = Math.min(1, t / 0.02, (d - t) / 0.03);
      const k = Math.floor(t0 * sr) + i;
      x[k] = (x[k] ?? 0) + 0.5 * env * (Math.sin(ph) + 0.35 * Math.sin(2 * ph) + 0.15 * Math.sin(3 * ph)) + noise * (Math.random() - 0.5);
    }
    t0 += beats * q;
  }
  return x;
}

describe("analyseMelody", () => {
  it("hears a G major line at 96 BPM", () => {
    const r = analyseMelody(hum([[67, 1], [69, 1], [71, 1], [74, 1], [72, 1], [71, 1], [69, 1], [67, 2]], 96), 44100);
    expect(r.names.join(" ")).toBe("G A B D C B A G");
    expect(r.key).toBe("G major");
    expect(r.bpm).toBe(96);
    expect(r.text).toContain("G4 (half)");
  });

  it("hears a low D minor line at 72 BPM with more noise", () => {
    const r = analyseMelody(hum([[50, 1], [52, 1], [53, 2], [57, 1], [55, 1], [53, 1], [52, 1], [50, 2]], 72, 44100, 0.06), 44100);
    expect(r.names.join(" ")).toBe("D E F A G F E D");
    expect(r.key).toBe("D minor");
  });
});

describe("repeated notes", () => {
  // two notes on the same pitch, sung "da-da": the loudness dips between them
  const SR = 44100;
  const take = (notes: [number, number][], legato = false) => {
    const out: number[] = [];
    let ph = 0;
    for (const [hz, dur] of notes) {
      const n = Math.floor(dur * SR);
      for (let i = 0; i < n; i++) {
        const t = i / SR, left = (n - i) / SR;
        ph += (2 * Math.PI * hz) / SR;
        const env = Math.min(1, t / 0.03) * Math.min(1, left / (legato ? 0.01 : 0.06));
        out.push(env * (0.5 * Math.sin(ph) + 0.2 * Math.sin(2 * ph)));
      }
    }
    return new Float32Array(out);
  };
  it("keeps 'C C G G' as four notes, not two long ones", () => {
    const m = analyseMelody(take([[261.6, 0.6], [261.6, 0.6], [392, 0.6], [392, 0.6]]), SR);
    expect(m.notes.length).toBe(4);
    expect(m.notes.map((n) => n.midi)).toEqual([60, 60, 67, 67]);
  });
  it("does not split one long note", () => {
    const m = analyseMelody(take([[220, 0.5], [261.6, 1.8], [220, 0.5]]), SR);
    expect(m.notes.map((n) => n.midi)).toEqual([57, 60, 57]);
  });
});

describe("with a metronome", () => {
  it("uses the known tempo and hears dotted rhythms and sixteenths", () => {
    const r = analyseMelody(hum([[67, 1.5], [69, 0.5], [71, 0.25], [72, 0.25], [74, 0.5], [76, 2]], 80), 44100, { bpm: 80, skip: 0.2 });
    expect(r.bpm).toBe(80);
    expect(r.items.map((i) => i.len)).toEqual([6, 2, 1, 1, 2, 8]);
    expect(r.text).toContain("G4 (dotted quarter)");
    expect(r.text).toContain("B4 (sixteenth)");
  });
});

describe("check step", () => {
  it("rebuilds text and names after an edit", () => {
    const m = rebuildMelody([{ midi: 69, len: 4 }, { midi: -1, len: 2 }, { midi: 70, len: 2 }], 90, "D minor");
    expect(m.text).toBe("A4 (quarter), rest (eighth), Bb4 (eighth)");
    expect(m.names).toEqual(["A", "B♭"]);
  });
  it("draws a small score with bar lines and ties", () => {
    const abc = melodyAbc([{ midi: 60, len: 12 }, { midi: 62, len: 8 }, { midi: 64, len: 12 }], "C major", 96);
    expect(abc).toContain("K:C");
    expect(abc.split("\n").pop()).toBe("C12 D4- | D4 E12 |]");
  });
});
