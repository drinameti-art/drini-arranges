// Drini on Claude (Anthropic), with the owner's own ANTHROPIC_API_KEY from Lovable Secrets.
// The arrangement comes back through a forced tool call, so it always matches the schema, and the
// answer is streamed so long scores don't hit request time limits. Server-only: the key never
// reaches the browser.
import type { ModelMessage } from "ai";

export const CLAUDE_MODEL = process.env["DRINI_CLAUDE_MODEL"] || "claude-opus-5-5";

/** JSON schema of the arrangement (kept in step with arrangementSchema in drini.server.ts). */
const ARRANGEMENT_TOOL = {
  name: "write_arrangement",
  description: "Return the finished arrangement.",
  input_schema: {
    type: "object",
    properties: {
      title: { type: "string" },
      key: { type: "string" },
      meter: { type: "string" },
      bars: { type: "number" },
      abc: { type: "string", description: "Full ABC 2.1 score, or for a revision of only some parts, just those parts' [V:id] lines" },
      summary: { type: "string", description: "1–2 sentences in Drini's voice for the chat" },
      notes: {
        type: "array",
        items: { type: "object", properties: { bar: { type: "number" }, text: { type: "string" } }, required: ["bar", "text"] },
      },
    },
    required: ["title", "key", "meter", "bars", "abc", "summary", "notes"],
  },
} as const;

type Block =
  | { type: "text"; text: string }
  | { type: "image"; source: { type: "base64"; media_type: string; data: string } }
  | { type: "document"; source: { type: "base64"; media_type: "application/pdf"; data: string } };

/** AI SDK messages → Anthropic messages. Returns null for content Claude can't take (then the caller falls back). */
export function toAnthropic(messages: ModelMessage[]): { role: "user" | "assistant"; content: Block[] }[] | null {
  const out: { role: "user" | "assistant"; content: Block[] }[] = [];
  for (const m of messages) {
    if (m.role !== "user" && m.role !== "assistant") continue;
    const parts = typeof m.content === "string" ? [{ type: "text", text: m.content }] : (m.content as unknown as Record<string, unknown>[]);
    const blocks: Block[] = [];
    for (const p of parts) {
      if (p["type"] === "text" && typeof p["text"] === "string") { if (p["text"].trim()) blocks.push({ type: "text", text: p["text"] }); continue; }
      if (p["type"] === "file" && typeof p["data"] === "string") {
        const media = String(p["mediaType"] ?? "");
        const data = p["data"].replace(/^data:[^,]*,/, "");
        if (media === "application/pdf") blocks.push({ type: "document", source: { type: "base64", media_type: "application/pdf", data } });
        else if (/^image\/(jpeg|png|webp|gif)$/.test(media)) blocks.push({ type: "image", source: { type: "base64", media_type: media, data } });
        else return null;
        continue;
      }
      return null;
    }
    if (!blocks.length) continue;
    // Anthropic wants alternating turns: merge two in a row from the same side
    const last = out[out.length - 1];
    if (last && last.role === m.role) last.content.push(...blocks);
    else out.push({ role: m.role, content: blocks });
  }
  return out.length && out[0]!.role === "user" ? out : null;
}

export class ClaudeError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

/** Runs one arrangement request on Claude and returns the tool input (unvalidated). */
export async function callClaude(apiKey: string, system: string, messages: ReturnType<typeof toAnthropic> & object): Promise<unknown> {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": apiKey, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({
      model: CLAUDE_MODEL,
      max_tokens: 32000,
      stream: true,
      // the long house-style prompt is the same for many requests: let Anthropic cache it
      system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
      messages,
      tools: [ARRANGEMENT_TOOL],
      tool_choice: { type: "tool", name: ARRANGEMENT_TOOL.name },
    }),
  });
  if (!res.ok || !res.body) {
    const text = await res.text().catch(() => "");
    throw new ClaudeError(res.status, text.slice(0, 500));
  }
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  let json = "";
  let stop = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i: number;
    while ((i = buf.indexOf("\n\n")) >= 0) {
      const chunk = buf.slice(0, i);
      buf = buf.slice(i + 2);
      const data = chunk.split("\n").filter((l) => l.startsWith("data:")).map((l) => l.slice(5).trim()).join("");
      if (!data) continue;
      let ev: { type?: string; delta?: { type?: string; partial_json?: string; stop_reason?: string }; error?: { type?: string; message?: string } };
      try { ev = JSON.parse(data); } catch { continue; }
      if (ev.type === "content_block_delta" && ev.delta?.type === "input_json_delta") json += ev.delta.partial_json ?? "";
      else if (ev.type === "message_delta" && ev.delta?.stop_reason) stop = ev.delta.stop_reason;
      else if (ev.type === "error") throw new ClaudeError(ev.error?.type === "overloaded_error" ? 529 : 500, ev.error?.message ?? "stream error");
    }
  }
  if (stop === "max_tokens") throw new ClaudeError(413, "The arrangement was too long to finish.");
  if (!json) throw new ClaudeError(500, "No arrangement in the answer.");
  return JSON.parse(json);
}
