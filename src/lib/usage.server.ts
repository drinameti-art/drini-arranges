import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { creditUsage, toPlan, UNLIMITED, type CreditGrant, type Plan, type Usage } from "./plan-limits";

/** Which payment mode's grants count: the one the configured Creem key belongs to. */
function paymentEnvironment(): "production" | "sandbox" | null {
  const key = process.env["CREEM_API_KEY"];
  if (!key || !key.startsWith("creem_")) return null;
  return key.startsWith("creem_test_") ? "sandbox" : "production";
}

type Db = SupabaseClient<Database>;
/** Free arrangements this month and paid grants with how many of each are used. Works with the user's client (RLS) or the service role. */
async function readCredits(db: Db, userId: string, plan: Plan, now: Date) {
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
  const { data: free, error } = await db.from("arrangement_usage").select("created_at")
    .eq("user_id", userId).is("grant_id", null).gte("created_at", monthStart).limit(50);
  if (error) throw new Error("Could not read your usage");
  const env = paymentEnvironment();
  let grants: CreditGrant[] = [];
  if (env) {
    const { data: rows, error: e2 } = await db.from("arrangement_credit_grants").select("id,credits,expires_at")
      .eq("user_id", userId).eq("environment", env).gt("expires_at", now.toISOString()).order("expires_at", { ascending: true }).limit(200);
    if (e2) throw new Error("Could not read your arrangements");
    const ids = (rows ?? []).map((r) => r.id);
    const used = new Map<string, number>();
    if (ids.length) {
      const { data: spent, error: e3 } = await db.from("arrangement_usage").select("grant_id").eq("user_id", userId).in("grant_id", ids).limit(10000);
      if (e3) throw new Error("Could not read your usage");
      for (const row of spent ?? []) if (row.grant_id) used.set(row.grant_id, (used.get(row.grant_id) ?? 0) + 1);
    }
    grants = (rows ?? []).map((r) => ({ id: r.id, credits: r.credits, expiresAt: new Date(r.expires_at), used: used.get(r.id) ?? 0 }));
  }
  return creditUsage(plan, (free ?? []).map((r) => new Date(r.created_at)), grants, now);
}

/** The signed-in user's plan and usage, read with their own (RLS-scoped) client. */
export async function fetchUsage(supabase: SupabaseClient<Database>, userId: string, now = new Date()): Promise<Usage> {
  const { data: profile, error } = await supabase.from("profiles").select("plan").eq("id", userId).maybeSingle();
  if (error) throw new Error("Could not read your plan");
  const plan = toPlan(profile?.plan);
  const { grantToUse: _next, ...usage } = await readCredits(supabase, userId, plan, now);
  // accounts given the "unlimited" role (and the admin) are never limited
  const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", userId);
  if ((roles ?? []).some((r) => r.role === "unlimited" || r.role === "admin")) {
    return { ...usage, unlimited: true, limit: UNLIMITED, left: UNLIMITED };
  }
  return usage;
}

/** Count one new arrangement against the free allowance or the oldest paid grant (service role: users cannot insert usage rows). */
export async function recordUsage(userId: string, scoreId?: string | null) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  let grantId: string | null = null;
  try {
    const { data: profile } = await supabaseAdmin.from("profiles").select("plan").eq("id", userId).maybeSingle();
    grantId = (await readCredits(supabaseAdmin, userId, toPlan(profile?.plan), new Date())).grantToUse;
  } catch (e) { console.error("[usage] could not pick a grant", e instanceof Error ? e.message : "unknown"); }
  const { error } = await supabaseAdmin.from("arrangement_usage").insert({ user_id: userId, score_id: scoreId ?? null, grant_id: grantId });
  if (error) console.error("[usage] insert failed", error.message);
}

/** Chat revisions and automatic fixes already used for one arrangement (RLS: own rows only). */
export async function fetchRevisionCounts(supabase: SupabaseClient<Database>, userId: string, arrangementId: string) {
  const count = async (kind: "chat" | "fix") => {
    const { count: n, error } = await supabase
      .from("revision_usage")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("arrangement_id", arrangementId)
      .eq("kind", kind);
    if (error) throw new Error("Could not read your revisions");
    return n ?? 0;
  };
  const [chat, fix] = await Promise.all([count("chat"), count("fix")]);
  return { chat, fix };
}

/** Count one revision (service role: users cannot insert usage rows). */
export async function recordRevision(userId: string, arrangementId: string, kind: "chat" | "fix") {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error } = await supabaseAdmin.from("revision_usage").insert({ user_id: userId, arrangement_id: arrangementId, kind });
  if (error) console.error("[usage] revision insert failed", error.message);
}
