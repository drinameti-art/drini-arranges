// Turns a mono recording of one melody line (humming, singing, one instrument)
// into notes, a tempo and a likely key. Pure functions, no dependencies.

export type Note = { midi: number; start: number; dur: number };
/** One note (or a rest, midi -1) with its length in sixteenth notes: what the user checks and edits. */
export type MelodyItem = { midi: number; len: number };
export type Melody = { notes: Note[]; bpm: number; key: string; text: string; names: string[]; items: MelodyItem[] };

const NAMES = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];

export function midiName(m: number) {
  return `${NAMES[((m % 12) + 12) % 12]}${Math.floor(m / 12) - 1}`;
}

/** YIN pitch estimate for one frame, in Hz, or null when the frame is unvoiced. */
export function detectPitch(frame: Float32Array, sampleRate: number, minHz = 70, maxHz = 1100): number | null {
  const n = frame.length;
  const maxTau = Math.min(Math.floor(sampleRate / minHz), Math.floor(n / 2));
  const minTau = Math.max(2, Math.floor(sampleRate / maxHz));
  const d = new Float32Array(maxTau + 1);
  for (let tau = 1; tau <= maxTau; tau++) {
    let s = 0;
    for (let i = 0; i < n - maxTau; i++) {
      const diff = frame[i]! - frame[i + tau]!;
      s += diff * diff;
    }
    d[tau] = s;
  }
  // cumulative mean normalised difference
  let running = 0;
  const cmnd = new Float32Array(maxTau + 1);
  cmnd[0] = 1;
  for (let tau = 1; tau <= maxTau; tau++) {
    running += d[tau]!;
    cmnd[tau] = running > 0 ? (d[tau]! * tau) / running : 1;
  }
  const threshold = 0.15;
  let tau = -1;
  for (let t = minTau; t <= maxTau; t++) {
    if (cmnd[t]! < threshold) {
      while (t + 1 <= maxTau && cmnd[t + 1]! < cmnd[t]!) t++;
      tau = t;
      break;
    }
  }
  if (tau < 0) return null;
  // parabolic interpolation around the minimum
  const a = cmnd[tau - 1] ?? cmnd[tau]!;
  const b = cmnd[tau]!;
  const c = cmnd[tau + 1] ?? cmnd[tau]!;
  const denom = a + c - 2 * b;
  const shift = denom !== 0 ? (a - c) / (2 * denom) : 0;
  return sampleRate / (tau + shift);
}

const hzToMidi = (hz: number) => 69 + 12 * Math.log2(hz / 440);

/** Frame-by-frame pitch track → stable notes (seconds). */
export function extractNotes(samples: Float32Array, sampleRate: number): Note[] {
  const win = sampleRate >= 22050 ? 2048 : 1024;
  const hop = win / 4;
  const frameDur = hop / sampleRate;
  // loudness gate relative to the loudest part of the take
  const rms: number[] = [];
  for (let i = 0; i + win <= samples.length; i += hop) {
    let s = 0;
    for (let j = i; j < i + win; j++) s += samples[j]! * samples[j]!;
    rms.push(Math.sqrt(s / win));
  }
  const peak = Math.max(1e-6, ...rms);
  const track: (number | null)[] = [];
  for (let f = 0, i = 0; i + win <= samples.length; f++, i += hop) {
    if (rms[f]! < peak * 0.12) { track.push(null); continue; }
    const hz = detectPitch(samples.subarray(i, i + win), sampleRate);
    track.push(hz ? hzToMidi(hz) : null);
  }
  // median filter (5 frames) to remove octave blips
  const smooth = track.map((v, i) => {
    if (v === null) return null;
    const w = track.slice(Math.max(0, i - 2), i + 3).filter((x): x is number => x !== null).sort((x, y) => x - y);
    return w[Math.floor(w.length / 2)] ?? v;
  });
  // short-window loudness for each hop, to hear re-attacks: a repeated note ("da-da", "hm-hm") on the same
  // pitch shows up as a dip in loudness between the two notes, not as a change of pitch
  const env: number[] = [];
  for (let f = 0, i = 0; i + win <= samples.length; f++, i += hop) {
    const c = i + win / 2 - hop / 2;
    let e = 0;
    for (let j = Math.max(0, c); j < Math.min(samples.length, c + hop); j++) e += samples[j]! * samples[j]!;
    env.push(Math.sqrt(e / hop));
  }
  const dipAt = (f: number) => {
    const e = env[f]!;
    const before = Math.max(...env.slice(Math.max(0, f - 8), f));
    const after = Math.max(...env.slice(f + 1, f + 9));
    return e <= (env[f - 1] ?? Infinity) && e <= (env[f + 1] ?? Infinity) && e < 0.55 * before && e < 0.55 * after;
  };
  // group consecutive frames on the same semitone
  const notes: Note[] = [];
  let cur: { midi: number; startF: number; endF: number; sum: number; count: number } | null = null;
  const flush = () => {
    if (cur && (cur.endF - cur.startF + 1) * frameDur >= 0.09) {
      notes.push({ midi: Math.round(cur.sum / cur.count), start: cur.startF * frameDur, dur: (cur.endF - cur.startF + 1) * frameDur });
    }
    cur = null;
  };
  smooth.forEach((v, f) => {
    if (v === null) { flush(); return; }
    const m = Math.round(v);
    if (cur && Math.abs(m - cur.sum / cur.count) < 0.75 && !dipAt(f)) { cur.endF = f; cur.sum += v; cur.count++; }
    else { flush(); cur = { midi: m, startF: f, endF: f, sum: v, count: 1 }; }
  });
  flush();
  // merge a note into the previous one when it repeats the same pitch with no gap and no re-attack
  // (a pitch wobble split it); repeated notes sung on purpose are separated by a loudness dip above
  const merged: Note[] = [];
  for (const n of notes) {
    const prev = merged[merged.length - 1];
    const startF = Math.round(n.start / frameDur);
    const reattack = startF > 0 && startF < env.length - 1 && [startF - 1, startF, startF + 1].some((k) => k > 0 && k < env.length - 1 && dipAt(k));
    if (prev && prev.midi === n.midi && n.start - (prev.start + prev.dur) < 0.04 && !reattack) prev.dur = n.start + n.dur - prev.start;
    else merged.push({ ...n });
  }
  return merged;
}

/** Tempo so that the most common note length is a quarter note, kept between 60 and 140 BPM. */
export function estimateBpm(notes: Note[]): number {
  if (!notes.length) return 96;
  const iois = notes.slice(1).map((n, i) => n.start - notes[i]!.start).filter((x) => x > 0.12);
  const src = iois.length ? iois : notes.map((n) => n.dur);
  const sorted = [...src].sort((a, b) => a - b);
  let beat = sorted[Math.floor(sorted.length / 2)] ?? 0.6;
  let bpm = 60 / beat;
  while (bpm < 60) bpm *= 2;
  while (bpm > 140) bpm /= 2;
  return Math.round(bpm);
}

// Krumhansl–Kessler key profiles
const MAJOR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const MINOR = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
const KEY_NAMES = ["C", "Db", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];

export function guessKey(notes: Note[]): string {
  const hist = new Array(12).fill(0) as number[];
  for (const n of notes) { const pc = ((n.midi % 12) + 12) % 12; hist[pc] = (hist[pc] ?? 0) + n.dur; }
  const corr = (profile: number[], tonic: number) => {
    const p = profile.map((_, i) => profile[(i - tonic + 12) % 12]!);
    const mx = hist.reduce((s, v) => s + v, 0) / 12;
    const mp = p.reduce((s, v) => s + v, 0) / 12;
    let num = 0, dx = 0, dp = 0;
    for (let i = 0; i < 12; i++) { num += (hist[i]! - mx) * (p[i]! - mp); dx += (hist[i]! - mx) ** 2; dp += (p[i]! - mp) ** 2; }
    return dx && dp ? num / Math.sqrt(dx * dp) : -1;
  };
  let best = { score: -Infinity, name: "C major" };
  for (let t = 0; t < 12; t++) {
    const maj = corr(MAJOR, t), min = corr(MINOR, t);
    if (maj > best.score) best = { score: maj, name: `${KEY_NAMES[t]} major` };
    if (min > best.score) best = { score: min, name: `${KEY_NAMES[t]} minor` };
  }
  return best.name;
}

/** Lengths in sixteenths that a hummed note is rounded to, with their names for Drini. */
export const LENGTHS: Record<number, string> = { 1: "sixteenth", 2: "eighth", 3: "dotted eighth", 4: "quarter", 6: "dotted quarter", 8: "half", 12: "dotted half", 16: "whole" };
const ALLOWED = Object.keys(LENGTHS).map(Number);
const nearestLen = (x: number) => ALLOWED.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a));

const pcName = (m: number) => NAMES[((m % 12) + 12) % 12]!.replace("#", "♯").replace(/^([A-G])b$/, "$1♭");

/** The melody as text for Drini ("A4 (quarter), C5 (eighth), rest (eighth), …"). */
export function melodyText(items: MelodyItem[]): string {
  return items.map((it) => `${it.midi < 0 ? "rest" : midiName(it.midi)} (${LENGTHS[it.len] ?? `${it.len} sixteenths`})`).join(", ");
}

/** Text, note names and the rest of a melody, rebuilt after the user edits notes, tempo or key. */
export function rebuildMelody(items: MelodyItem[], bpm: number, key: string): Pick<Melody, "items" | "bpm" | "key" | "text" | "names"> {
  return { items, bpm, key, text: melodyText(items), names: items.filter((i) => i.midi >= 0).map((i) => pcName(i.midi)) };
}

/**
 * Everything Drini needs: notes with lengths, tempo and key. With a metronome the tempo is known
 * (opts.bpm), the count-in is skipped (opts.skip seconds) and silences become rests; without one the
 * tempo is guessed from the note spacing.
 */
export function analyseMelody(input: Float32Array, inputRate: number, opts: { bpm?: number; skip?: number } = {}): Melody {
  const { samples, sampleRate } = downsample(input, inputRate);
  const skip = opts.skip ?? 0;
  const notes = extractNotes(samples, sampleRate)
    .filter((n) => n.start + n.dur > skip + 0.05)
    .map((n) => (n.start < skip ? { ...n, dur: n.dur - (skip - n.start), start: skip } : n))
    .slice(0, 64);
  const bpm = opts.bpm ?? estimateBpm(notes);
  const key = guessKey(notes);
  const sixteenth = 15 / bpm;
  const items: MelodyItem[] = [];
  notes.forEach((n, i) => {
    const next = notes[i + 1];
    const span = next ? next.start - n.start : n.dur;
    if (opts.bpm && next) {
      // known tempo: the sung length, then a rest for a clear silence before the next note
      const len = nearestLen(Math.max(1, n.dur / sixteenth));
      const gap = Math.round(span / sixteenth) - len;
      items.push({ midi: n.midi, len });
      if (gap >= 2) items.push({ midi: -1, len: nearestLen(Math.min(16, gap)) });
    } else {
      items.push({ midi: n.midi, len: nearestLen(Math.min(16, Math.max(2, span / sixteenth))) });
    }
  });
  return { notes, ...rebuildMelody(items, bpm, key) };
}

/** A small ABC score of the melody for the check step (4/4, bar lines, ties across bars). */
export function melodyAbc(items: MelodyItem[], key: string, bpm: number): string {
  const k = /^([A-G][#b]?)\s+(major|minor)/i.exec(key);
  const K = k ? `${k[1]}${/minor/i.test(k[2]!) ? "m" : ""}` : "C";
  const note = (m: number) => {
    if (m < 0) return "z";
    const pc = ((m % 12) + 12) % 12, oct = Math.floor(m / 12) - 1;
    const base = ["C", "^C", "D", "_E", "E", "F", "^F", "G", "_A", "A", "_B", "B"][pc]!;
    const acc = base.length > 1 ? base[0] : "";
    const letter = base.slice(-1);
    return acc + (oct >= 5 ? letter.toLowerCase() + "'".repeat(oct - 5) : letter + ",".repeat(Math.max(0, 4 - oct)));
  };
  let out = "", pos = 0;
  for (const it of items) {
    let left = it.len;
    while (left > 0) {
      const room = 16 - (pos % 16);
      const take = Math.min(left, room);
      out += `${note(it.midi)}${take === 1 ? "" : take} `;
      left -= take;
      pos += take;
      if (left > 0 && it.midi >= 0) out = out.trimEnd() + "- ";
      if (pos % 16 === 0) out += "| ";
    }
  }
  return `X:1\nM:4/4\nL:1/16\nQ:1/4=${bpm}\nK:${K}\n${out.trim()}${pos % 16 === 0 ? "]" : " |]"}`;
}

/** Average blocks of samples down to about 11 kHz: plenty for a voice and much faster to analyse. */
export function downsample(samples: Float32Array, sampleRate: number) {
  const factor = Math.max(1, Math.round(sampleRate / 11025));
  if (factor === 1) return { samples, sampleRate };
  const out = new Float32Array(Math.floor(samples.length / factor));
  for (let i = 0; i < out.length; i++) {
    let s = 0;
    for (let j = 0; j < factor; j++) s += samples[i * factor + j] ?? 0;
    out[i] = s / factor;
  }
  return { samples: out, sampleRate: sampleRate / factor };
}

/** Mix any AudioBuffer-like input down to mono. */
export function toMono(channels: Float32Array[]): Float32Array {
  if (channels.length === 1) return channels[0]!;
  const len = channels[0]?.length ?? 0;
  const out = new Float32Array(len);
  for (const ch of channels) for (let i = 0; i < len; i++) out[i] = (out[i] ?? 0) + (ch[i] ?? 0) / channels.length;
  return out;
}
