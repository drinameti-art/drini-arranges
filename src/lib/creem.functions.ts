import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { creemEnvironment, safeOrigin } from "./creem-rules";

function config() {
  const apiKey = process.env["CREEM_API_KEY"];
  if (!apiKey || !process.env["CREEM_WEBHOOK_SECRET"]) return null;
  return { apiKey, environment: creemEnvironment(apiKey) };
}

export const beginCreemCheckout = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ plan: z.enum(["pro", "studio"]), origin: z.string().url() }).parse(input))
  .handler(async ({ data, context }) => {
    try {
      const creem = config();
      if (!creem) return { ok: false as const, reason: "unconfigured" as const };
      // Auth revalidates the bearer; never trust an email or user id from the browser.
      const { data: auth, error } = await context.supabase.auth.getUser();
      if (error || !auth.user?.email || auth.user.id !== context.userId) throw new Error("Account unavailable");
      const { createPlanCheckout } = await import("./creem.server");
      const url = await createPlanCheckout(creem, context.userId, auth.user.email, data.plan, safeOrigin(data.origin));
      return { ok: true as const, url };
    } catch (error) {
      console.error("Creem checkout failed", error instanceof Error ? error.message : "unknown");
      return { ok: false as const, reason: "failed" as const };
    }
  });

export const openCreemPortal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    try {
      const creem = config();
      if (!creem) throw new Error("Payments unavailable");
      const { data: profile, error } = await context.supabase.from("profiles").select("plan,paddle_customer_id,paddle_environment").eq("id", context.userId).single();
      if (error || !profile.paddle_customer_id || profile.plan === "free" || profile.paddle_environment !== creem.environment) throw new Error("Subscription unavailable");
      const { customerPortal } = await import("./creem.server");
      return { ok: true as const, url: await customerPortal(creem, profile.paddle_customer_id) };
    } catch { return { ok: false as const }; }
  });
