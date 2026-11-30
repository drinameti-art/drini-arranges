import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { computeUsage, periodStart, toPlan, UNLIMITED, type Usage } from "./plan-limits";

/** The signed-in user's plan and usage, read with their own (RLS-scoped) client. */
export async function fetchUsage(supabase: SupabaseClient<Database>, userId: string, now = new Date()): Promise<Usage> {
  const { data: profile, error } = await supabase.from("profiles").select("plan").eq("id", userId).maybeSingle();
  if (error) throw new Error("Could not read your plan");
  const plan = toPlan(profile?.plan);
  const { data: rows, error: e2 } = await supabase
    .from("arrangement_usage")
    .select("created_at")
    .eq("user_id", userId)
    .gte("created_at", periodStart(plan, now).toISOString())
    .order("created_at", { ascending: true })
    .limit(200);
  if (e2) throw new Error("Could not read your usage");
  const usage = computeUsage(plan, (rows ?? []).map((r) => new Date(r.created_at)), now);
  // accounts given the "unlimited" role (and the admin) are never limited
  const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", userId);
  if ((roles ?? []).some((r) => r.role === "unlimited" || r.role === "admin")) {
    return { ...usage, unlimited: true, limit: UNLIMITED, left: UNLIMITED };
  }
  return usage;
}

/** Count one new arrangement (service role: users cannot insert usage rows). */
export async function recordUsage(userId: string, scoreId?: string | null) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error } = await supabaseAdmin.from("arrangement_usage").insert({ user_id: userId, score_id: scoreId ?? null });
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
