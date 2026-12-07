import { Link } from "@tanstack/react-router";

/** The barline + whole note D: a barline, a small gap, and a bowl whose hole is a slanted whole-note counter. */
const D_STEM = "M0 0h6.5v44H0Z";
const D_BOWL = "M9.5 0h10a22 22 0 0 1 0 44h-10ZM25.91 25.45A5.6 11.6 38 1 0 17.09 18.55A5.6 11.6 38 1 0 25.91 25.45Z";

/** The D on its own, in the current text colour. Size it with a height; the width follows. */
export function BarlineD({ className = "h-[0.66em] w-auto" }: { className?: string }) {
  return (
    <svg viewBox="0 0 41.5 44" className={className} aria-hidden fill="currentColor">
      <path d={D_STEM} />
      <path d={D_BOWL} fillRule="evenodd" />
    </svg>
  );
}

/** The app icon: the D on a rounded tile. Ink tile in light mode, light tile in dark mode; `inverted` swaps them. */
export function LogoMark({ className = "h-9 w-9", inverted = false }: { className?: string; inverted?: boolean }) {
  const tile = inverted ? "fill-[var(--bg)]" : "fill-[var(--text)]";
  const mark = inverted ? "fill-[var(--text)]" : "fill-[var(--bg)]";
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <rect width="64" height="64" rx="14" className={tile} />
      <g transform="translate(15.1 14.08) scale(0.8145)" className={mark}>
        <path d={D_STEM} />
        <path d={D_BOWL} fillRule="evenodd" />
      </g>
    </svg>
  );
}

/** The wordmark: DriniArranges in Newsreader, with the barline D as its first letter. */
export function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2.5" aria-label="DriniArranges home">
      <LogoMark className="h-8 w-8" />
      <span className="whitespace-nowrap font-display text-[1.375rem] leading-none tracking-[-0.015em] text-ink">
        <BarlineD className="mr-[0.03em] inline-block h-[0.66em] w-auto align-baseline" />
        <span className="font-medium">rini</span>
        <span className="font-normal text-graphite">Arranges</span>
      </span>
    </Link>
  );
}

export function Spark({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 10 10" className={className} aria-hidden>
      <path d="M5 0l1.4 3.6L10 5 6.4 6.4 5 10 3.6 6.4 0 5l3.6-1.4z" fill="currentColor" />
    </svg>
  );
}
