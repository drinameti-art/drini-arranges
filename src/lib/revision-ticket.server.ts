// Signed "revision tickets": each arrangement gets a ticket from the server, and every chat revision
// trades it for the next one with the count increased. The browser can't edit the count (the HMAC
// would no longer match), so the per-arrangement chat limit is enforced on the server without a
// database table. One automatic fix pass is allowed per step and does not count.
type Ticket = { a: string; u: string; n: number; f: 0 | 1; t: number };

const enc = new TextEncoder();
const b64 = (bytes: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

async function key() {
  const secret = process.env["REVISION_SECRET"] || process.env["SUPABASE_SERVICE_ROLE_KEY"] || "";
  if (!secret) throw new Error("No secret for revision tickets");
  return crypto.subtle.importKey("raw", enc.encode(`drini-revisions:${secret}`), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

export async function signTicket(t: Ticket): Promise<string> {
  const body = b64(enc.encode(JSON.stringify(t)));
  const sig = await crypto.subtle.sign("HMAC", await key(), enc.encode(body));
  return `${body}.${b64(sig)}`;
}

export async function readTicket(token: string | undefined, userId: string): Promise<Ticket | null> {
  if (!token) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  try {
    const ok = await crypto.subtle.verify("HMAC", await key(), unb64(sig), enc.encode(body));
    if (!ok) return null;
    const t = JSON.parse(new TextDecoder().decode(unb64(body))) as Ticket;
    return t.u === userId && typeof t.n === "number" ? t : null;
  } catch {
    return null;
  }
}

export function newTicket(userId: string): Ticket {
  return { a: crypto.randomUUID(), u: userId, n: 0, f: 0, t: Date.now() };
}
