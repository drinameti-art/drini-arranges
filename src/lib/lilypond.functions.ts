import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Engraves a score with LilyPond on the DriniArranges LilyPond service (lilypond-server/). The site writes
 * the LilyPond source itself (src/lib/lilypond.ts); MusicXML through musicxml2ly is also accepted.
 * LILYPOND_URL (the service address) and LILYPOND_KEY (its RENDER_KEY) live in Secrets; the key never
 * reaches the browser. Returns the PDF as base64, or ok:false so the app can use its built-in PDF.
 */
export const engraveWithLilypond = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    ly: z.string().min(1).max(3_000_000).optional(),
    scores: z.array(z.string().min(1).max(1_500_000)).min(1).max(40).optional(),
    title: z.string().max(200),
  }).refine((v) => !!v.ly || !!v.scores).parse(d))
  .handler(async ({ data }) => {
    const url = process.env["LILYPOND_URL"];
    const key = process.env["LILYPOND_KEY"];
    if (!url || !key) return { ok: false as const, reason: "unconfigured" as const };
    try {
      const res = await fetch(`${url.replace(/\/+$/, "")}/render`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Render-Key": key },
        body: JSON.stringify(data.ly ? { ly: data.ly } : { scores: data.scores, title: data.title, staffSize: 19 }),
        signal: AbortSignal.timeout(110_000),
      });
      if (!res.ok) return { ok: false as const, reason: "failed" as const };
      const buf = new Uint8Array(await res.arrayBuffer());
      let bin = "";
      for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
      return { ok: true as const, pdf: btoa(bin) };
    } catch {
      return { ok: false as const, reason: "failed" as const };
    }
  });
