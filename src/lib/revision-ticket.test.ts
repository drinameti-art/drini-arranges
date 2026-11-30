import { describe, expect, it } from "vitest";
import { newTicket, readTicket, signTicket } from "./revision-ticket.server";
import { REVISION_LIMITS } from "./revision-limits";

process.env["REVISION_SECRET"] = "test-secret";

describe("revision tickets", () => {
  it("round-trips for the same user", async () => {
    const t = { ...newTicket("u1"), n: 2 };
    const back = await readTicket(await signTicket(t), "u1");
    expect(back?.n).toBe(2);
  });
  it("rejects another user's ticket and an edited count", async () => {
    const token = await signTicket({ ...newTicket("u1"), n: 3 });
    expect(await readTicket(token, "u2")).toBeNull();
    const [body, sig] = token.split(".");
    const json = JSON.parse(Buffer.from(body!.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString());
    const forged = Buffer.from(JSON.stringify({ ...json, n: 0 })).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    expect(await readTicket(`${forged}.${sig}`, "u1")).toBeNull();
  });
  it("has the plan limits Drin chose", () => {
    expect(REVISION_LIMITS).toEqual({ free: 3, pro: 10, studio: 20 });
  });
});
