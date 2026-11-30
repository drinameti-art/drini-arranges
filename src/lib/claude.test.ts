import { describe, expect, it } from "vitest";
import type { ModelMessage } from "ai";
import { toAnthropic } from "./claude.server";

describe("toAnthropic", () => {
  it("turns text and sheet-music files into Claude content and merges same-side turns", () => {
    const msgs = [
      { role: "user", content: "Make it for flute" },
      { role: "user", content: [{ type: "text", text: "Here it is" }, { type: "file", data: "data:application/pdf;base64,QUJD", mediaType: "application/pdf", filename: "a.pdf" }] },
      { role: "assistant", content: "Done" },
    ] as unknown as ModelMessage[];
    const out = toAnthropic(msgs)!;
    expect(out.map((m) => m.role)).toEqual(["user", "assistant"]);
    expect(out[0]!.content[2]).toEqual({ type: "document", source: { type: "base64", media_type: "application/pdf", data: "QUJD" } });
  });
  it("gives up on content Claude can't read, so the gateway is used instead", () => {
    const msgs = [{ role: "user", content: [{ type: "file", data: "AAAA", mediaType: "audio/wav" }] }] as unknown as ModelMessage[];
    expect(toAnthropic(msgs)).toBeNull();
  });
});
