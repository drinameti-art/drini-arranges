import { createFileRoute } from "@tanstack/react-router";
import { creemEnvironment, creemEventSchema, SUBSCRIPTION_EVENTS } from "@/lib/creem-rules";

const LIMIT = 262144;

export const Route = createFileRoute("/api/public/creem-webhook")({
  staticData: { sitemap: false },
  server: { handlers: {
    POST: async ({ request }) => {
      const secret = process.env["CREEM_WEBHOOK_SECRET"];
      const apiKey = process.env["CREEM_API_KEY"];
      if (!secret || !apiKey) return new Response("Webhook unavailable", { status: 503 });
      if (Number(request.headers.get("content-length")) > LIMIT) return new Response("Payload too large", { status: 413 });
      const reader = request.body?.getReader();
      if (!reader) return new Response("Missing body", { status: 400 });
      const chunks: Uint8Array[] = [];
      let length = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        length += value.byteLength;
        if (length > LIMIT) { await reader.cancel(); return new Response("Payload too large", { status: 413 }); }
        chunks.push(value);
      }
      const bytes = new Uint8Array(length);
      let offset = 0;
      for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
      const rawBody = new TextDecoder().decode(bytes);
      const { verifyCreemSignature } = await import("@/lib/creem-signature.server");
      if (!verifyCreemSignature(rawBody, request.headers.get("creem-signature"), secret)) return new Response("Invalid signature", { status: 401 });
      let input: unknown;
      try { input = JSON.parse(rawBody); } catch { return new Response("Invalid JSON", { status: 400 }); }
      const parsed = creemEventSchema.safeParse(input);
      if (!parsed.success) return new Response("Ignored", { status: 200 });
      const event = parsed.data;
      const environment = creemEnvironment(apiKey);
      try {
        const server = await import("@/lib/creem.server");
        if (event.eventType === "checkout.completed") {
          if (event.object.metadata?.["kind"] === "sheet") await server.applySheetCheckout(event, environment);
          else await server.applyPlanEvent(event, environment);
        } else if (event.eventType === "refund.created") {
          await server.applyRefund(event, environment);
        } else if (SUBSCRIPTION_EVENTS.some((type) => type === event.eventType)) {
          await server.applyPlanEvent(event, environment);
        }
        return new Response("OK", { status: 200 });
      } catch (error) {
        // 5xx makes Creem retry (30 s, 5 min, 30 min, 6 h); the event log ignores repeats.
        console.error("Creem webhook failed", event.eventType, error instanceof Error ? error.message : "unknown");
        return new Response("Please retry", { status: 503 });
      }
    },
  } },
});
