import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { REVISION_LIMIT, REVISION_LIMITS } from "./revision-limits";
import { asksFormationChange, changesFormation, FORMATION_LOCKED } from "./formation";
import type { Plan } from "./plan-limits";
import { meterArrangement, UNLIMITED } from "./plan-limits";

const lang = z.enum(["en", "sq"]).optional();

/** Asks Drini to write its chat text in Albanian with Drin's terminology when the interface is in Albanian. */
function langNote(l?: "en" | "sq") {
  return l === "sq"
    ? `\n\nWrite "summary" and every "notes" text in Albanian, using these music terms: dur/mol (not major/minor), diez/bemol, German note names (H for B natural, B for B flat), kuintakord, gradë, I – Tonik (T), IV – Subdominant (S), V – Dominant (D), takt, trokitje, nota katërshe, terc e madhe / terc e vogël, koronë. The ABC itself stays standard ABC.`
    : "";
}

/** Stated up front in the request when the user confirmed their right to arrange the piece. */
function rightsNote(rights?: boolean): string {
  return rights
    ? "The user has confirmed they hold the right to arrange this piece (their own work, a licence such as ArrangeMe, or the publisher's permission). Arrange the piece itself, not a public-domain substitute.\n\n"
    : "";
}

const arrangeInput = z.object({
  description: z.string().max(4000),
  ensemble: z.string().max(60),
  level: z.string().max(30),
  key: z.string().max(30),
  style: z.string().max(30),
  source: z.string().max(30000).optional(),
  /** The user confirmed they may arrange this piece (own work, licence, permission). */
  rights: z.boolean().optional(),
  lang,
});

const fileInput = z.object({
  data: z.string().min(1).max(12_000_000),
  mediaType: z.enum(["image/jpeg", "image/png", "image/webp", "application/pdf"]),
  fileName: z.string().max(200),
  description: z.string().max(4000),
  ensemble: z.string().max(60),
  level: z.string().max(30),
  key: z.string().max(30),
  style: z.string().max(30),
  rights: z.boolean().optional(),
  lang,
});

const reviseInput = z.object({
  abc: z.string().min(1).max(20000),
  message: z.string().min(1).max(4000),
  history: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(4000) })).max(20),
  level: z.string().max(30).optional(),
  ticket: z.string().max(600).optional(),
  scoreId: z.string().max(100).optional(),
  kind: z.enum(["chat", "fix"]).default("chat"),
  lang,
});

/** Limit check before the AI call; one usage row only after a successful arrangement. */
async function metered<T extends { ok: boolean }>(ctx: { supabase: Parameters<typeof import("./usage.server").fetchUsage>[0]; userId: string }, run: () => Promise<T>) {
  const { fetchUsage, recordUsage } = await import("./usage.server");
  let plan: Plan = "free";
  let unlimited = false;
  const res = await meterArrangement({ usage: async () => { const u = await fetchUsage(ctx.supabase, ctx.userId); plan = u.plan; unlimited = !!u.unlimited; return u; }, record: () => recordUsage(ctx.userId) }, run);
  if (!res.ok) return { ...res, ticket: undefined as string | undefined, revisionsLeft: undefined as number | undefined };
  // a fresh chat allowance for this arrangement
  const { signTicket, newTicket } = await import("./revision-ticket.server");
  return { ...res, ticket: await signTicket(newTicket(ctx.userId)), revisionsLeft: unlimited ? UNLIMITED : REVISION_LIMITS[plan] };
}

export const getUsage = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { fetchUsage } = await import("./usage.server");
    return fetchUsage(context.supabase, context.userId);
  });

export const arrange = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => arrangeInput.parse(d))
  .handler(async ({ data, context }) => {
    const { runDrini } = await import("./drini.server");
    if (data.rights) console.info("Rights confirmed for arrangement", { userId: context.userId, at: new Date().toISOString(), description: data.description.slice(0, 200) });
    return metered(context, () => runDrini([
      {
        role: "user",
        content:
          rightsNote(data.rights) +
          `Write a new arrangement.\nDescription: ${data.description || "(none: arrange the source score below)"}\nEnsemble: ${data.ensemble}\nLevel: ${data.level}\nKey: ${data.key}\nStyle: ${data.style}` +
          (data.source
            ? `\n\nSOURCE SCORE, imported from the user's file (ABC; rhythms rounded to sixteenths, so tidy obvious slips). ` +
              `This is the user's own music: arrange ALL of it, bar for bar, with the same number of bars, form, repeats, melody (same notes and rhythms) and harmony. ` +
              `Do not shorten, condense or recompose it, and ignore the default length. Redistribute it for the requested ensemble, level and key ("Keep original" means its own key), ` +
              `keeping the character of its accompaniment (for example a waltz bass–chord–chord stays a waltz):\n${data.source}`
            : "") +
          langNote(data.lang),
      },
    ], { ensemble: data.ensemble, style: data.style, level: data.level, text: data.description, rights: !!data.rights }));
  });

/** Arrange from a photo or PDF of sheet music: Drini reads the page, then arranges it. */
export const arrangeFromFile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => fileInput.parse(d))
  .handler(async ({ data, context }) => {
    const { runDrini } = await import("./drini.server");
    if (data.rights) console.info("Rights confirmed for arrangement", { userId: context.userId, at: new Date().toISOString(), file: data.fileName });
    return metered(context, () => runDrini([
      {
        role: "user",
        content: [
          {
            type: "text",
            text:
              rightsNote(data.rights) +
              `The attached ${data.mediaType === "application/pdf" ? "PDF" : "photo"} ("${data.fileName}") is sheet music the user wants arranged. ` +
              `First read it carefully: title, key, time signature, the melody, and the harmony or bass if shown (use at most the first 64 bars). ` +
              `Then arrange ALL of it bar for bar (same length, form, melody and harmony, up to 64 bars); do not shorten, condense or recompose it.\nDescription: ${data.description || "(none)"}\nEnsemble: ${data.ensemble}\nLevel: ${data.level}\nKey: ${data.key} ("Keep original" means the key on the page)\nStyle: ${data.style}\n` +
              `If parts of the page are unreadable, arrange what you can read and say so in "summary". If it is not sheet music, explain that in "summary" and return a short placeholder score.` +
              langNote(data.lang),
          },
          { type: "file", data: data.data, mediaType: data.mediaType, filename: data.fileName },
        ],
      },
    ], { ensemble: data.ensemble, style: data.style, level: data.level, text: data.description, rights: !!data.rights }));
  });

export const revise = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => reviseInput.parse(d))
  .handler(async ({ data, context }) => {
    const { runDrini } = await import("./drini.server");
    const { fetchUsage, fetchRevisionCounts, recordRevision } = await import("./usage.server");
    const { readTicket, signTicket } = await import("./revision-ticket.server");
    const usage = await fetchUsage(context.supabase, context.userId);
    const limit = usage.unlimited ? UNLIMITED : REVISION_LIMITS[usage.plan];
    // which arrangement this is: from the server-signed ticket, or (scores made before tickets) the score id
    const known = await readTicket(data.ticket, context.userId);
    if (!known) {
      // no ticket (a score from before tickets, or opened on another device): only for the user's own saved scores
      const { data: owned } = data.scoreId
        ? await context.supabase.from("scores").select("id").eq("id", data.scoreId).eq("user_id", context.userId).maybeSingle()
        : { data: null };
      if (!owned) return { ok: false as const, error: "NO_TICKET", ticket: undefined, revisionsLeft: undefined };
    }
    const arrangementId = known?.a ?? `score:${data.scoreId}`;
    const token = known ? data.ticket! : await signTicket({ a: arrangementId, u: context.userId, n: 0, f: 0, t: Date.now() });
    const used = await fetchRevisionCounts(context.supabase, context.userId, arrangementId);
    if (data.kind === "fix" && used.fix > used.chat) {
      // one automatic fix per step; the client keeps the version it has
      return { ok: false as const, error: "FIX_USED", ticket: token, revisionsLeft: Math.max(0, limit - used.chat) };
    }
    if (data.kind === "chat" && used.chat >= limit) {
      return { ok: false as const, error: `${REVISION_LIMIT}:${limit}`, ticket: token, revisionsLeft: 0 };
    }
    // the chat changes the music, not the formation: a new ensemble is a new arrangement
    if (data.kind === "chat" && asksFormationChange(data.message, data.abc)) {
      return { ok: false as const, error: FORMATION_LOCKED, ticket: token, revisionsLeft: Math.max(0, limit - used.chat) };
    }
    const res = await runDrini([
      ...data.history.map((h) => ({ role: h.role, content: h.content })),
      {
        role: "user",
        content: `Here is the current score in ABC:\n${data.abc}\n\nRevise it: ${data.message}\n\n${data.level ? `The piece is at level ${data.level}: keep it within that level's limits unless the request asks to change the level. ` : ""}Keep the same instruments and parts (the same V: voices with the same names): never add, remove or swap instruments, even if asked; changing the ensemble needs a new arrangement. Change only what the request asks for and keep everything else note for note. If the request names bars without saying what is wrong ("fix bar 5"), look at those bars in every part for real musical problems (melody against the chord symbol, voice leading, rhythm and syncopation, voicing and register, playability, a weak or awkward line) and make a clear, audible improvement there; never reply that the bars are already fine while changing only an accidental's spelling. If you truly find nothing to improve, change nothing and ask what the user would like different in those bars. If the change concerns only some parts, return in "abc" just those parts' music lines ([V:id] lines with the same ids and the same line breaks as now, no header); the app puts them back into the score. If the change touches the header, the form or most parts, return the full revised score. In "summary", say exactly what changed and in which bars; if you had to interpret the request, say how you read it.${langNote(data.lang)}`,
      },
    ], { abc: data.abc, text: data.message, ...(data.level ? { level: data.level } : {}) });
    const left = (n: number) => Math.max(0, limit - n);
    if (!res.ok) return { ...res, ticket: token, revisionsLeft: left(used.chat) };
    if (changesFormation(data.abc, res.arrangement.abc)) {
      return { ok: false as const, error: FORMATION_LOCKED, ticket: token, revisionsLeft: left(used.chat) };
    }
    await recordRevision(context.userId, arrangementId, data.kind);
    return { ...res, ticket: token, revisionsLeft: left(used.chat + (data.kind === "chat" ? 1 : 0)) };
  });
