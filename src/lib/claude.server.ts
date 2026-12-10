// Drini on Claude (Anthropic), with the owner's own ANTHROPIC_API_KEY from Lovable Secrets.
// The arrangement comes back as plain-text JSON and is validated by the caller; the
// answer is streamed so long scores don't hit request time limits. Server-only: the key never
// reaches the browser.
import type { ModelMessage } from "ai";

export const CLAUDE_MODEL = process.env["DRINI_CLAUDE_MODEL"] || "claude-opus-5-5";

/** JSON schema of the arrangement (kept in step with arrangementSchema in drini.server.ts). */
const ARRANGEMENT_SCHEMA = {
  type: "object",
  properties: {
    title: { type: "string" },
    key: { type: "string" },
    meter: { type: "string" },
    bars: { type: "number" },
    abc: {
      type: "string",
      description:
        "Full ABC 2.1 score, or for a revision of only some parts, just those parts' [V:id] lines",
    },
    summary: { type: "string", description: "1–2 sentences in Drini's voice for the chat" },
    notes: {
      type: "array",
      items: {
        type: "object",
        properties: { bar: { type: "number" }, text: { type: "string" } },
        required: ["bar", "text"],
      },
    },
  },
  required: ["title", "key", "meter", "bars", "abc", "summary", "notes"],
} as const;

type Block =
  | { type: "text"; text: string }
  | { type: "image"; source: { type: "base64"; media_type: string; data: string } }
  | { type: "document"; source: { type: "base64"; media_type: "application/pdf"; data: string } };

/** AI SDK messages → Anthropic messages. Returns null for content Claude can't take (then the caller falls back). */
export function toAnthropic(
  messages: ModelMessage[],
): { role: "user" | "assistant"; content: Block[] }[] | null {
  const out: { role: "user" | "assistant"; content: Block[] }[] = [];
  for (const m of messages) {
    if (m.role !== "user" && m.role !== "assistant") continue;
    const parts =
      typeof m.content === "string"
        ? [{ type: "text", text: m.content }]
        : (m.content as unknown as Record<string, unknown>[]);
    const blocks: Block[] = [];
    for (const p of parts) {
      if (p["type"] === "text" && typeof p["text"] === "string") {
        if (p["text"].trim()) blocks.push({ type: "text", text: p["text"] });
        continue;
      }
      if (p["type"] === "file" && typeof p["data"] === "string") {
        const media = String(p["mediaType"] ?? "");
        const data = p["data"].replace(/^data:[^,]*,/, "");
        if (media === "application/pdf")
          blocks.push({
            type: "document",
            source: { type: "base64", media_type: "application/pdf", data },
          });
        else if (/^image\/(jpeg|png|webp|gif)$/.test(media))
          blocks.push({ type: "image", source: { type: "base64", media_type: media, data } });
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
  return out[0]?.role === "user" ? out : null;
}

export class ClaudeError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Anthropic's web search, so Drini can check copyright status and find public-domain sources. */
export const WEB_SEARCH_TOOL = { type: "web_search_20250305", name: "web_search", max_uses: 3 } as const;

const ANSWER_RULES = (search: boolean) =>
  `Return only one JSON object matching this schema:\n${JSON.stringify(ARRANGEMENT_SCHEMA)}\n` +
  (search
    ? "Use web search only to check whether a piece is still under copyright or to find a public-domain piece and a reliable transcription of it, and search at most a few times. Your final answer is the JSON object alone: no markdown fences and no text before or after it."
    : "Do not use tools, markdown fences, or text outside the JSON.") +
  " Put the ABC score in the abc string, escaping newlines and quotation marks as valid JSON.";

/** The answer's text blocks, last first: with web search, Claude may write a line before searching. */
export function parseAnswer(blocks: string[]): unknown {
  const tidy = (t: string) =>
    t
      .trim()
      .replace(/^```(?:json)?\s*\n?([\s\S]*?)\n?```$/i, "$1")
      .trim();
  for (const b of [...blocks].reverse()) {
    try {
      return JSON.parse(tidy(b));
    } catch {
      /* try the next block */
    }
  }
  const all = blocks.join("");
  const start = all.indexOf("{");
  const end = all.lastIndexOf("}");
  if (start >= 0 && end > start) {
    try {
      return JSON.parse(all.slice(start, end + 1));
    } catch {
      /* fall through */
    }
  }
  throw new ClaudeError(500, "The arrangement response was not valid JSON.");
}

/** Runs a plain-text generation request; the caller validates the parsed arrangement. */
export async function callClaude(
  apiKey: string,
  system: string,
  messages: ReturnType<typeof toAnthropic> & object,
): Promise<unknown> {
  const send = (search: boolean) =>
    fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: CLAUDE_MODEL,
        max_tokens: 32000,
        stream: true,
        // the long house-style prompt is the same for many requests: let Anthropic cache it
        system: [
          { type: "text", text: `${system}\n\n${ANSWER_RULES(search)}`, cache_control: { type: "ephemeral" } },
        ],
        ...(search ? { tools: [WEB_SEARCH_TOOL] } : {}),
        messages,
      }),
    });
  let res = await send(true);
  if (res.status === 400) {
    // web search switched off for this Claude organization: write without it rather than fail
    const text = await res.clone().text().catch(() => "");
    if (/web.?search|tool/i.test(text)) res = await send(false);
  }
  if (!res.ok || !res.body) {
    const text = await res.text().catch(() => "");
    throw new ClaudeError(res.status, text.slice(0, 500));
  }
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  const blocks: string[] = [];
  let stop = "";
  function consume(chunk: string) {
    const data = chunk
      .split(/\r?\n/)
      .filter((l) => l.startsWith("data:"))
      .map((l) => l.slice(5).trim())
      .join("\n");
    if (!data) return;
    let ev: {
      type?: string;
      index?: number;
      content_block?: { type?: string };
      delta?: { type?: string; text?: string; stop_reason?: string };
      error?: { type?: string; message?: string };
    };
    try {
      ev = JSON.parse(data);
    } catch {
      return;
    }
    if (ev.type === "content_block_start" && ev.content_block?.type === "text") blocks.push("");
    else if (ev.type === "content_block_delta" && ev.delta?.type === "text_delta") {
      if (!blocks.length) blocks.push("");
      blocks[blocks.length - 1] += ev.delta.text ?? "";
    }
    else if (ev.type === "message_delta" && ev.delta?.stop_reason) stop = ev.delta.stop_reason;
    else if (ev.type === "error")
      throw new ClaudeError(
        ev.error?.type === "overloaded_error" ? 529 : 500,
        ev.error?.message ?? "stream error",
      );
  }
  try {
    for (;;) {
      const { value, done } = await reader.read();
      buf += done ? dec.decode() : dec.decode(value, { stream: true });
      let boundary: RegExpExecArray | null;
      while ((boundary = /\r?\n\r?\n/.exec(buf))) {
        consume(buf.slice(0, boundary.index));
        buf = buf.slice(boundary.index + boundary[0].length);
      }
      if (done) {
        if (buf.trim()) consume(buf);
        break;
      }
    }
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
  if (stop === "max_tokens") throw new ClaudeError(413, "The arrangement was too long to finish.");
  if (!blocks.join("").trim()) {
    if (stop === "pause_turn") throw new ClaudeError(504, "The source search took too long.");
    throw new ClaudeError(500, "No arrangement in the answer.");
  }
  return parseAnswer(blocks);
}
