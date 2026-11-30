// The chat may change the music, not the formation. Changing the instruments or the ensemble is a new
// arrangement (and counts as one), so the server refuses such chat requests before calling the AI,
// and refuses an answer that adds, removes or swaps parts.
import { voiceIds } from "./abc-merge";

export const FORMATION_LOCKED = "FORMATION_LOCKED";

const INSTRUMENTS: [RegExp, string][] = [
  [/piano|pian[oi]?\b|keyboard|tastier/i, "piano"],
  [/violin(?!a)|violinë|violine/i, "violin"],
  [/viola\b|violë/i, "viola"],
  [/cello|violon[cç]el/i, "cello"],
  [/double bass|contrabass|kontrabas/i, "double bass"],
  [/guitar|kitar/i, "guitar"],
  [/flute|flaut|piccolo|fyell/i, "flute"],
  [/oboe|obo\b/i, "oboe"],
  [/clarinet|klarinet/i, "clarinet"],
  [/bassoon|fagot/i, "bassoon"],
  [/sax/i, "saxophone"],
  [/trumpet|trumbet|tromb[eë]t/i, "trumpet"],
  [/\bhorn\b|korno/i, "horn"],
  [/trombone|trombon/i, "trombone"],
  [/tuba/i, "tuba"],
  [/harp|harf/i, "harp"],
  [/organ\b|organo/i, "organ"],
  [/drum|percussion|bateri|daull|tapan/i, "drums"],
  [/accordion|fizarmonik/i, "accordion"],
  [/ukulele/i, "ukulele"],
  [/[cç]ifteli|lahut/i, "çifteli"],
  [/choir|\bkor\b|soprano|\balto\b|tenor|voice|vocal|zë\b|këngëtar/i, "voice"],
];
const ENSEMBLE = /\b(string quartet|quartet|kuartet|trio|duet|duo|quintet|kuintet|orchestra|orkest[eë]r|band|bend|ensemble|ansambël|ansambel|4 hands|four hands|katër duar)\b/i;
const CHANGE = /\b(for|arrange|rearrange|change|switch|replace|instead|turn|convert|transform|make it|add|remove|without|drop|delete|take out|swap|give it to|për|ndrysho|zëvendëso|kthe|shto|hiq|pa |fshi|bëje)\b/i;
const REMOVE = /\b(remove|without|drop|delete|take out|hiq|pa |fshi)\b/i;

function instrumentsIn(text: string): Set<string> {
  const out = new Set<string>();
  for (const [re, name] of INSTRUMENTS) if (re.test(text)) out.add(name);
  return out;
}

/** The instruments of a score, from its voice names (and drum staves). */
export function scoreInstruments(abc: string): Set<string> {
  const names = [...abc.matchAll(/^V:[^\n]*?(?:name|nm)="([^"]+)"/gm)].map((m) => m[1]).join(" ");
  const set = instrumentsIn(names);
  if (/clef=perc/.test(abc)) set.add("drums");
  return set;
}

/**
 * True when a chat message asks to change the formation: a new ensemble, an instrument the score
 * doesn't have, or removing one it has. Moving material between existing parts is allowed
 * ("give the melody to the cello" when there is a cello).
 */
export function asksFormationChange(message: string, abc: string): boolean {
  const msg = message.toLowerCase();
  if (!CHANGE.test(msg)) return false;
  if (ENSEMBLE.test(msg)) return true;
  const have = scoreInstruments(abc);
  const named = instrumentsIn(msg);
  for (const n of named) {
    if (!have.has(n)) return true;
    if (REMOVE.test(msg)) return true;
  }
  return false;
}

/** True when the AI's answer adds, removes or replaces parts compared with the score it was given. */
export function changesFormation(oldAbc: string, newAbc: string): boolean {
  const oldIds = new Set(voiceIds(oldAbc));
  const newIds = voiceIds(newAbc);
  if (newIds.some((id) => !oldIds.has(id))) return true;
  const full = /^X:/m.test(newAbc) && /^K:/m.test(newAbc);
  if (full && newIds.length !== oldIds.size) return true;
  if (full) {
    const a = [...scoreInstruments(oldAbc)].sort().join(), b = [...scoreInstruments(newAbc)].sort().join();
    if (a !== b) return true;
  }
  return false;
}
