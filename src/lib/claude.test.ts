import { afterEach, describe, expect, it, vi } from "vitest";
import type { ModelMessage } from "ai";
import { callClaude, parseAnswer, toAnthropic, WEB_SEARCH_TOOL } from "./claude.server";

describe("toAnthropic", () => {
  it("turns text and sheet-music files into Claude content and merges same-side turns", () => {
    const msgs = [
      { role: "user", content: "Make it for flute" },
      {
        role: "user",
        content: [
          { type: "text", text: "Here it is" },
          {
            type: "file",
            data: "data:application/pdf;base64,QUJD",
            mediaType: "application/pdf",
            filename: "a.pdf",
          },
        ],
      },
      { role: "assistant", content: "Done" },
    ] as unknown as ModelMessage[];
    const out = toAnthropic(msgs);
    expect(out?.map((m) => m.role)).toEqual(["user", "assistant"]);
    expect(out?.[0]?.content[2]).toEqual({
      type: "document",
      source: { type: "base64", media_type: "application/pdf", data: "QUJD" },
    });
  });
  it("gives up on content Claude can't read, so the gateway is used instead", () => {
    const msgs = [
      { role: "user", content: [{ type: "file", data: "AAAA", mediaType: "audio/wav" }] },
    ] as unknown as ModelMessage[];
    expect(toAnthropic(msgs)).toBeNull();
  });
});

describe("Claude plain-text arrangement requests", () => {
  afterEach(() => vi.unstubAllGlobals());
  const arrangement = {
    title: "Melodi ë",
    key: "C",
    meter: "4/4",
    bars: 4,
    abc: 'X:1\nT:Melodi ë\nM:4/4\nL:1/4\nK:C\n"C"C E G E | F A G F | E G F D | E D B, C |]',
    summary: "A gentle melody.",
    notes: [{ bar: 4, text: "Finish softly." }],
  };
  const messages = [
    { role: "user" as const, content: [{ type: "text" as const, text: "A gentle melody." }] },
  ];
  function mockStream(text: string, stop = "end_turn", newline = "\n") {
    const events = [
      {
        type: "content_block_delta",
        delta: { type: "thinking_delta", thinking: "Not part of the result" },
      },
      ...[text.slice(0, 30), text.slice(30)].map((part) => ({
        type: "content_block_delta",
        delta: { type: "text_delta", text: part },
      })),
      { type: "message_delta", delta: { stop_reason: stop } },
    ];
    const bytes = new TextEncoder().encode(
      events.map((event) => `data: ${JSON.stringify(event)}`).join(newline + newline),
    );
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        for (let i = 0; i < bytes.length; i += 7) controller.enqueue(bytes.slice(i, i + 7));
        controller.close();
      },
    });
    const fetchMock = vi.fn().mockResolvedValue(new Response(stream));
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  }
  it("offers web search, never forces a tool, and returns the complete streamed score", async () => {
    const fetchMock = mockStream(JSON.stringify(arrangement), "end_turn", "\r\n");
    expect(await callClaude("test-key", "Keep musical rules.", messages)).toEqual(arrangement);
    const options = fetchMock.mock.calls[0]?.[1] as RequestInit | undefined;
    const body = JSON.parse(String(options?.body)) as Record<string, unknown>;
    expect(body["tools"]).toEqual([WEB_SEARCH_TOOL]);
    expect(body).not.toHaveProperty("tool_choice");
    expect(body["stream"]).toBe(true);
    expect(JSON.stringify(body["system"])).toContain("Keep musical rules.");
    expect(JSON.stringify(body["system"])).toContain("Return only one JSON object");
  });
  it("accepts a JSON code fence without losing ABC quotes or newlines", async () => {
    mockStream(`\`\`\`json\n${JSON.stringify(arrangement)}\n\`\`\``);
    expect(await callClaude("test-key", "Rules", messages)).toEqual(arrangement);
  });
  it("rejects truncated scores instead of returning incomplete JSON", async () => {
    mockStream(JSON.stringify(arrangement), "max_tokens");
    await expect(callClaude("test-key", "Rules", messages)).rejects.toMatchObject({ status: 413 });
  });
  it("rejects non-JSON text", async () => {
    mockStream("Sorry, there is no score.");
    await expect(callClaude("test-key", "Rules", messages)).rejects.toThrow("not valid JSON");
  });
  it("takes the JSON from the last text block when Claude wrote a line before searching", () => {
    expect(parseAnswer(["I'll check whether this song is public domain.", JSON.stringify(arrangement)])).toEqual(arrangement);
    expect(parseAnswer([`Here it is: ${JSON.stringify(arrangement)}`])).toEqual(arrangement);
  });
  it("preserves stream overload failures", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          new Response(
            'data: {"type":"error","error":{"type":"overloaded_error","message":"Busy"}}\n\n',
          ),
        ),
    );
    await expect(callClaude("test-key", "Rules", messages)).rejects.toMatchObject({ status: 529 });
  });
});
