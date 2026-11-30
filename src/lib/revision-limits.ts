// How many times one arrangement can be revised in the Drini chat, per plan.
import type { Plan } from "./plan-limits";

export const REVISION_LIMITS: Record<Plan, number> = { free: 3, pro: 10, studio: 20 };
export const REVISION_LIMIT = "REVISION_LIMIT";
