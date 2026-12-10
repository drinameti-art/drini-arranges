import { describe, expect, it } from "vitest";
import { createHmac } from "node:crypto";
import { verifyCreemSignature } from "./creem-signature.server";
import { accessFor, creemEnvironment, creemEventSchema, eventTime, modeMatches, planForProduct, planProducts, safeOrigin } from "./creem-rules";

describe("Creem signature", () => {
  const body = JSON.stringify({ id: "evt_1", eventType: "subscription.paid" });
  const sign = (secret: string, raw = body) => createHmac("sha256", secret).update(raw).digest("hex");
  it("accepts a correct signature and rejects tampering", () => {
    expect(verifyCreemSignature(body, sign("whsec"), "whsec")).toBe(true);
    expect(verifyCreemSignature(body + " ", sign("whsec"), "whsec")).toBe(false);
    expect(verifyCreemSignature(body, sign("other"), "whsec")).toBe(false);
    expect(verifyCreemSignature(body, null, "whsec")).toBe(false);
    expect(verifyCreemSignature(body, "not-hex", "whsec")).toBe(false);
  });
});

describe("Creem rules", () => {
  it("reads the mode from the key", () => {
    expect(creemEnvironment("creem_test_abc")).toBe("sandbox");
    expect(creemEnvironment("creem_abc")).toBe("production");
    expect(() => creemEnvironment(undefined)).toThrow();
  });
  it("maps the test products to plans", () => {
    const products = planProducts("sandbox", {});
    expect(planForProduct("prod_1N7HK41knBzL9oBLwSpP4C", products)).toBe("pro");
    expect(planForProduct("prod_784T8C7T8unR4qKXWIhP2i", products)).toBe("studio");
    expect(planForProduct("prod_sheet", products)).toBe(null);
    const live = planProducts("production", {});
    expect(planForProduct("prod_5cLgmqm67DBImu2t4J1Yel", live)).toBe("pro");
    expect(planForProduct("prod_48BlmYA6xr10rv1emOtPOO", live)).toBe("studio");
    expect(planForProduct("prod_1N7HK41knBzL9oBLwSpP4C", live)).toBe(null);
  });
  it("keeps access while past due and removes it on cancel, expiry or pause", () => {
    expect(accessFor("subscription.paid", "active", "pro")).toBe("pro");
    expect(accessFor("subscription.past_due", "past_due", "studio")).toBe("studio");
    expect(accessFor("subscription.scheduled_cancel", "scheduled_cancel", "pro")).toBe("pro");
    expect(accessFor("subscription.canceled", "canceled", "pro")).toBe("free");
    expect(accessFor("subscription.expired", "active", "pro")).toBe("free");
    expect(accessFor("subscription.update", "unpaid", "pro")).toBe("free");
  });
  it("never lets a test event touch live accounts", () => {
    expect(modeMatches("test", "sandbox")).toBe(true);
    expect(modeMatches("prod", "sandbox")).toBe(false);
    expect(modeMatches("test", "production")).toBe(false);
  });
  it("only returns to our own site", () => {
    expect(safeOrigin("https://driniarranges.app/pricing")).toBe("https://driniarranges.app");
    expect(safeOrigin("https://id-preview--x.lovable.app")).toBe("https://id-preview--x.lovable.app");
    expect(() => safeOrigin("https://evil.example")).toThrow();
    expect(() => safeOrigin("http://driniarranges.app")).toThrow();
  });
  it("parses Creem's event shape and epoch-millisecond times", () => {
    const event = creemEventSchema.parse({ id: "evt_1", eventType: "subscription.paid", created_at: 1728734327412,
      object: { id: "sub_1", status: "active", mode: "test", customer: { id: "cust_1", email: "a@b.c" }, product: { id: "prod_1N7HK41knBzL9oBLwSpP4C" }, metadata: { user_id: "00000000-0000-4000-8000-000000000000" }, current_period_end_date: "2026-12-17T00:00:00.000Z" } });
    expect(event.object.id).toBe("sub_1");
    expect(eventTime(1728734327412)).toBe("2024-10-12T11:58:47.412Z");
  });
});
