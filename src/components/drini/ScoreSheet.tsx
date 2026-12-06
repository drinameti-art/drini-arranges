import { useEffect, useImperativeHandle, useMemo, useRef, forwardRef } from "react";
import { reflowAbc } from "@/lib/abc-reflow";
import { SOUND_FONT_URLS, oneLabelPerInstrument, playbackOptions, withInstruments } from "@/lib/abc-tools";
import { pedalPiano, withCountIn, withoutVoices } from "@/lib/abc-parts";

/** Practice settings for playback: tempo in percent, voices to mute, bars to loop, a count-in bar. */
export type PlayOptions = { tempo?: number; muted?: string[]; loop?: { from: number; to: number } | null; countIn?: boolean };
export type ScoreSheetHandle = {
  play: (opts?: PlayOptions) => Promise<void>; pause: () => void; resume: () => void; stop: () => void;
  /** Jump to a point of the piece, 0 = start, 1 = end (while playing). */
  seek: (fraction: number) => void;
};

// Only one score plays at a time: starting one silences any older player (a previous draft, the upload preview…).
let activeStop: (() => void) | null = null;

export type Highlight = { bar: number; label: string };
type Props = {
  abc: string; highlights?: Highlight[]; onEnded?: () => void;
  /** Called during playback with how far it has got (0–1). */
  onProgress?: (fraction: number) => void;
  /** Called during playback when a new bar starts (1-based), and with 0 when playback ends. */
  onBar?: (bar: number) => void;
  /** Scroll the page and the score box so the notes being played stay in view. */
  follow?: boolean;
};

/** Renders ABC notation with abcjs (loaded client-side only) and exposes synth playback. */
export const ScoreSheet = forwardRef<ScoreSheetHandle, Props>(function ScoreSheet(
  { abc: written, highlights = [], onEnded, onProgress, onBar, follow = true },
  ref,
) {
  // four bars per line on screen: the piece reads top to bottom and no bar is cut off at the side
  const abc = useMemo(() => reflowAbc(written, 4), [written]);
  const el = useRef<HTMLDivElement>(null);
  const highlightKey = highlights.map((h) => `${h.bar}:${h.label}`).join("|");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const state = useRef<{ abcjs?: any; visual?: any; synth?: any; timer?: any; abc?: string; total?: number | undefined }>({});
  const lastTop = useRef<number | null>(null);
  const lastBar = useRef(0);
  // the bar being played gets a soft brass box across all staves
  const markBar = (bar: number) => {
    if (bar === lastBar.current) return;
    lastBar.current = bar;
    el.current?.querySelectorAll(".drini-now").forEach((n) => n.remove());
    if (bar > 0 && el.current) drawBox(el.current, bar, "drini-now", { fill: "#B8925A", fillOpacity: 0.1, stroke: "#B8925A", strokeOpacity: 0.55 });
    onBar?.(bar);
  };
  const ready = useRef<Promise<void>>(Promise.resolve());
  const abcNow = useRef(abc);
  abcNow.current = abc;

  useEffect(() => {
    let cancelled = false;
    ready.current = import("abcjs").then((mod) => {
      const abcjs = mod.default ?? mod;
      if (cancelled || !el.current) return;
      const [visual] = abcjs.renderAbc(el.current, oneLabelPerInstrument(withInstruments(abc)), {
        responsive: "resize",
        add_classes: true,
        staffwidth: 760,
        paddingtop: 28,
        foregroundColor: "#14171E",
      });
      // keep a running player if only the highlights changed; anything else starts fresh
      const old = state.current;
      if (old.abc !== abc) { old.synth?.stop(); old.timer?.stop(); }
      state.current = old.abc === abc ? { ...old, abcjs, visual } : { abcjs, visual, abc };
      for (const h of highlights) drawHighlight(el.current, h.bar, h.label);
    });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abc, highlightKey]);

  useImperativeHandle(ref, () => ({
    async play(opts: PlayOptions = {}) {
      activeStop?.();
      await ready.current; // the score on screen must be rendered before it is played
      const { abcjs, visual, abc: drawn } = state.current;
      if (drawn !== abcNow.current) return;
      if (!abcjs?.synth?.supportsAudio()) return;
      // AudioContext must be created inside the user's click.
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const audioContext = new AC();
      await audioContext.resume();

      // what is heard: the score with muted parts taken out and, from the start, a bar of clicks
      const loop = opts.loop && opts.loop.to >= opts.loop.from ? opts.loop : null;
      const countIn = Boolean(opts.countIn) && !loop;
      const factor = Math.min(2, Math.max(0.25, (opts.tempo ?? 100) / 100));
      let audioAbc = withoutVoices(withInstruments(abcNow.current), opts.muted ?? []);
      if (countIn) audioAbc = withCountIn(audioAbc);
      const audioVisual = audioAbc === withInstruments(abcNow.current) ? visual : abcjs.renderAbc("*", audioAbc)[0];
      const msPerMeasure = audioVisual.millisecondsPerMeasure() / factor;
      const loopStart = loop ? ((loop.from - 1) * msPerMeasure) / 1000 : 0;
      const loopEnd = loop ? (loop.to * msPerMeasure) / 1000 : Infinity;

      const clear = () => el.current?.querySelectorAll(".abcjs-playing").forEach((n) => n.classList.remove("abcjs-playing"));
      const clearAll = () => { clear(); markBar(0); };
      let synth = new abcjs.synth.CreateSynth();
      const jumpBack = () => {
        synth.seek(loopStart, "seconds");
        timer.setProgress(loopStart, "seconds");
      };
      const timer = new abcjs.TimingCallbacks(visual, {
        qpm: visual.getBpm() * factor,
        extraMeasuresAtBeginning: countIn ? 1 : 0,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        eventCallback: (ev: any) => {
          clear();
          if (!ev) {
            if (loop) { jumpBack(); synth.start(); timer.start(); return; }
            onProgress?.(0);
            markBar(0);
            lastTop.current = null;
            onEnded?.();
            return;
          }
          if (loop && ev.milliseconds / 1000 >= loopEnd - 0.005) { jumpBack(); return; }
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const playingNow: any[] = (ev.elements ?? []).flat();
          playingNow.forEach((n) => n.classList?.add("abcjs-playing"));
          const mm = /abcjs-mm(\d+)/.exec(playingNow[0]?.getAttribute?.("class") ?? "");
          if (mm) markBar(Number(mm[1]) + 1);
          const total = timer.lastMoment || state.current.total || 0;
          if (total > 0) onProgress?.(Math.min(1, ev.milliseconds / total));
          // follow the music: when playback moves to a new line, bring it into view
          if (follow && playingNow[0] && ev.top !== lastTop.current) {
            lastTop.current = ev.top;
            playingNow[0].scrollIntoView?.({ behavior: "smooth", block: "nearest", inline: "center" });
          }
        },
      });
      const base = { visualObj: audioVisual, audioContext, millisecondsPerMeasure: msPerMeasure };
      const { soundFontUrl: _drop, ...options } = playbackOptions(audioAbc);
      void _drop;
      // MuseScore sounds first, then Musyng Kite, then abcjs's built-in set if neither can load
      const tries: (string | undefined)[] = [...SOUND_FONT_URLS, undefined];
      for (let i = 0; i < tries.length; i++) {
        const url = tries[i];
        try {
          if (i > 0) synth = new abcjs.synth.CreateSynth();
          await synth.init({
            ...base,
            options: { ...options, sequenceCallback: pedalPiano, ...(url ? { soundFontUrl: new URL(url, window.location.href).href } : {}) },
          });
          await synth.prime();
          break;
        } catch (err) {
          if (i === tries.length - 1) throw err;
        }
      }
      state.current.synth = synth;
      state.current.timer = timer;
      // length of the piece in ms, for the progress bar (abcjs gives seconds at the written tempo)
      const secs = Number(audioVisual.getTotalTime?.() ?? 0);
      state.current.total = secs > 0 ? (secs * 1000) / factor : undefined;
      activeStop = () => { synth.stop(); timer.stop(); clearAll(); onEnded?.(); };
      synth.start();
      timer.start();
      if (loop && loopStart > 0) jumpBack();
    },
    seek(fraction: number) {
      const { synth, timer } = state.current;
      if (!synth || !timer) return;
      const f = Math.min(0.999, Math.max(0, fraction));
      synth.seek(f);
      timer.setProgress(f);
      onProgress?.(f);
    },
    pause() {
      state.current.synth?.pause();
      state.current.timer?.pause();
    },
    resume() {
      state.current.synth?.resume();
      state.current.timer?.start();
    },
    stop() {
      state.current.synth?.stop();
      state.current.timer?.stop();
      markBar(0);
    },
  }));

  // Leaving the page or replacing the score stops its sound.
  useEffect(() => () => { state.current.synth?.stop(); state.current.timer?.stop(); }, []);
  useEffect(() => { state.current.synth?.stop(); state.current.timer?.stop(); }, [abc]);

  return <div ref={el} className="score-sheet w-full" />;
});

type BoxStyle = { fill: string; fillOpacity: number; stroke: string; strokeOpacity: number };

/** Draws a soft box around one bar (1-based) across all staves; returns its corner, or null if the bar isn't drawn. */
function drawBox(root: HTMLElement, bar: number, cls: string, style: BoxStyle): { x: number; y: number } | null {
  const svg = root.querySelector("svg");
  if (!svg || bar < 1) return null;
  const idx = bar - 1;
  // abcjs numbers measures from 0: "abcjs-mm{n}" counts through the whole tune, "abcjs-m{n}" restarts on each line.
  // only notes and rests: staff lines and text can carry measure classes too and would stretch the box over the whole system
  const pick = (c: string) => Array.from(svg.querySelectorAll<SVGGraphicsElement>(`.abcjs-note.${c}, .abcjs-rest.${c}`));
  let els = pick(`abcjs-mm${idx}`);
  if (!els.length) els = pick(`abcjs-m${idx}`);
  if (!els.length) return null;
  // If the bar sits on a later line, only box the elements on the first line it appears on.
  const lineOf = (e: Element) => /abcjs-l(\d+)/.exec(e.getAttribute("class") ?? "")?.[1];
  const firstLine = lineOf(els[0]!);
  if (firstLine !== undefined) els = els.filter((e) => lineOf(e) === firstLine);
  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
  for (const e of els) {
    const b = e.getBBox();
    if (!b.width && !b.height) continue;
    x1 = Math.min(x1, b.x); y1 = Math.min(y1, b.y);
    x2 = Math.max(x2, b.x + b.width); y2 = Math.max(y2, b.y + b.height);
  }
  if (!Number.isFinite(x1)) return null;
  const rect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
  rect.setAttribute("class", cls);
  Object.entries({ x: x1 - 10, y: y1 - 10, width: x2 - x1 + 20, height: y2 - y1 + 20, rx: 6, fill: style.fill, "fill-opacity": style.fillOpacity, stroke: style.stroke, "stroke-opacity": style.strokeOpacity })
    .forEach(([k, v]) => rect.setAttribute(k, String(v)));
  svg.insertBefore(rect, svg.firstChild);
  return { x: x1, y: y1 };
}

/** Marks a bar Drini left a note on: a faint brass box with a small label. */
function drawHighlight(root: HTMLElement, bar: number, label: string) {
  const at = drawBox(root, bar, "drini-hl", { fill: "#B8925A", fillOpacity: 0.06, stroke: "#B8925A", strokeOpacity: 0.35 });
  const svg = root.querySelector("svg");
  if (!at || !svg) return;
  const text = document.createElementNS("http://www.w3.org/2000/svg", "text");
  text.setAttribute("class", "drini-hl");
  Object.entries({ x: at.x - 8, y: at.y - 16, fill: "#86663A", "font-size": "11", "font-family": "'IBM Plex Mono', ui-monospace, monospace", "font-weight": "500" })
    .forEach(([k, v]) => text.setAttribute(k, String(v)));
  text.textContent = label;
  svg.appendChild(text);
}
