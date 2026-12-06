import { useCallback, useEffect, useRef, useState } from "react";
import { analyseMelody, rebuildMelody, toMono, type Melody, type MelodyItem } from "@/lib/melody";
import { tr } from "@/lib/i18n";

export type RecorderStatus = "idle" | "recording" | "analysing" | "done" | "error";

const MAX_SECONDS = 30;
const METRO_KEY = "drini:metronome";

/** A short, unpitched woodblock-like click, so the pitch tracker doesn't mistake it for a sung note. */
function click(ctx: AudioContext, at: number, accent: boolean) {
  const len = Math.floor(ctx.sampleRate * 0.025);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const bp = ctx.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = accent ? 2600 : 1800;
  const g = ctx.createGain();
  g.gain.value = accent ? 0.9 : 0.55;
  src.connect(bp).connect(g).connect(ctx.destination);
  src.start(at);
}
const STORE_KEY = "drini:melody";

/** Save the last melody so the Studio can pick it up after the /record screen. */
export function storeMelody(m: StoredMelody | null) {
  try {
    if (m) sessionStorage.setItem(STORE_KEY, JSON.stringify({ text: m.text, key: m.key, bpm: m.bpm, names: m.names, items: m.items }));
    else sessionStorage.removeItem(STORE_KEY);
  } catch {
    // storage unavailable: the Studio will just ask for a new recording
  }
}

const ENSEMBLE_KEY = "drini:ensemble";

export function storeEnsemble(e: string) {
  try { sessionStorage.setItem(ENSEMBLE_KEY, e); } catch { /* ignore */ }
}

export function loadEnsemble(): string | null {
  try { return sessionStorage.getItem(ENSEMBLE_KEY); } catch { return null; }
}

export type StoredMelody = Pick<Melody, "text" | "key" | "bpm" | "names"> & { items?: MelodyItem[] };

export function loadMelody(): StoredMelody | null {
  try {
    const raw = sessionStorage.getItem(STORE_KEY);
    return raw ? (JSON.parse(raw) as StoredMelody) : null;
  } catch {
    return null;
  }
}

/** Records from the microphone (or reads an uploaded file) and turns it into notes, tempo and key. */
export function useMelodyRecorder() {
  const [status, setStatus] = useState<RecorderStatus>("idle");
  const [seconds, setSeconds] = useState(0);
  const [melody, setMelody] = useState<Melody | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [metronome, setMetronomeState] = useState<{ on: boolean; bpm: number }>({ on: true, bpm: 90 });
  const [countIn, setCountIn] = useState(0);
  useEffect(() => {
    try { const v = JSON.parse(localStorage.getItem(METRO_KEY) ?? "null") as { on: boolean; bpm: number } | null; if (v) setMetronomeState(v); } catch { /* ignore */ }
  }, []);
  const setMetronome = useCallback((v: { on: boolean; bpm: number }) => {
    const bpm = Math.min(180, Math.max(40, Math.round(v.bpm) || 90));
    setMetronomeState({ on: v.on, bpm });
    try { localStorage.setItem(METRO_KEY, JSON.stringify({ on: v.on, bpm })); } catch { /* ignore */ }
  }, []);
  const rec = useRef<{ recorder?: MediaRecorder; stream?: MediaStream; timer?: number; chunks: Blob[]; metro?: { ctx: AudioContext; timer: number; bpm: number; skip: number } }>({ chunks: [] });

  const cleanup = () => {
    window.clearInterval(rec.current.timer);
    if (rec.current.metro) { window.clearInterval(rec.current.metro.timer); void rec.current.metro.ctx.close(); }
    rec.current.stream?.getTracks().forEach((t) => t.stop());
    rec.current = { chunks: [] };
    setCountIn(0);
  };
  useEffect(() => cleanup, []);

  const analyse = useCallback(async (blob: Blob, timing?: { bpm: number; skip: number }) => {
    setStatus("analysing");
    setError(null);
    try {
      const buf = await blob.arrayBuffer();
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AC();
      const audio = await ctx.decodeAudioData(buf);
      void ctx.close();
      const channels = Array.from({ length: audio.numberOfChannels }, (_, i) => audio.getChannelData(i));
      // let the "Listening…" state paint before the (short) analysis runs
      await new Promise((r) => setTimeout(r, 30));
      const m = analyseMelody(toMono(channels), audio.sampleRate, timing ?? {});
      if (m.notes.length < 2) {
        setMelody(null);
        setError(tr("rec.err.quiet"));
        setStatus("error");
        return;
      }
      setMelody(m);
      storeMelody(m);
      setStatus("done");
    } catch {
      setMelody(null);
      setError(tr("rec.err.read"));
      setStatus("error");
    }
  }, []);

  const stop = useCallback(() => {
    const r = rec.current.recorder;
    if (r && r.state !== "inactive") r.stop();
  }, []);

  const start = useCallback(async () => {
    setError(null);
    setFileName(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError(tr("rec.err.browser"));
      setStatus("error");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      const recorder = new MediaRecorder(stream);
      rec.current = { recorder, stream, chunks: [] };
      recorder.ondataavailable = (e) => { if (e.data.size) rec.current.chunks.push(e.data); };
      recorder.onstop = () => {
        const blob = new Blob(rec.current.chunks, { type: recorder.mimeType || "audio/webm" });
        const m = rec.current.metro;
        const timing = m ? { bpm: m.bpm, skip: m.skip } : undefined;
        cleanup();
        void analyse(blob, timing);
      };
      recorder.start();
      if (metronome.on) {
        // one bar of clicks counts the singer in, then the clicks keep the beat while recording
        const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AC();
        const beat = 60 / metronome.bpm;
        const t0 = ctx.currentTime + 0.1;
        let n = 0;
        const schedule = () => {
          while (t0 + n * beat < ctx.currentTime + 0.15) { click(ctx, t0 + n * beat, n % 4 === 0); n++; }
        };
        schedule();
        const timer = window.setInterval(schedule, 25);
        rec.current.metro = { ctx, timer, bpm: metronome.bpm, skip: 0.1 + 4 * beat };
        setCountIn(4);
        [3, 2, 1, 0].forEach((left, i) => window.setTimeout(() => { if (rec.current.metro?.timer === timer) setCountIn(left); }, (100 + (i + 1) * beat * 1000)));
      }
      setSeconds(0);
      setStatus("recording");
      const began = Date.now();
      rec.current.timer = window.setInterval(() => {
        const s = Math.floor((Date.now() - began) / 1000);
        setSeconds(s);
        if (s >= MAX_SECONDS) stop();
      }, 250);
    } catch {
      cleanup();
      setError(tr("rec.err.mic"));
      setStatus("error");
    }
  }, [analyse, stop, metronome]);

  const upload = useCallback(
    (file: File) => {
      setFileName(file.name);
      void analyse(file);
    },
    [analyse],
  );

  /** The user corrected notes, tempo or key in the check step. */
  const edit = useCallback((items: MelodyItem[], bpm: number, key: string) => {
    setMelody((prev) => {
      const next = { notes: prev?.notes ?? [], ...rebuildMelody(items, bpm, key) };
      storeMelody(next);
      return next;
    });
  }, []);

  return { status, seconds, melody, error, fileName, start, stop, upload, edit, metronome, setMetronome, countIn, recording: status === "recording" };
}

export function formatTime(s: number) {
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
