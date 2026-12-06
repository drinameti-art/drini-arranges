// Hands a Drini score to the shop's admin page: its PDF, its ABC (for the listening preview) and
// the details to fill in. Kept in sessionStorage for one page change.
export type ShopDraft = { title: string; ensemble: string; level: string; description: string; abc: string; pdf: string };

const KEY = "drini:shopDraft";

export function saveShopDraft(d: ShopDraft): boolean {
  try { sessionStorage.setItem(KEY, JSON.stringify(d)); return true; } catch { return false; }
}

export function takeShopDraft(): ShopDraft | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    sessionStorage.removeItem(KEY);
    return JSON.parse(raw) as ShopDraft;
  } catch { return null; }
}

export function bytesToBase64(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

export function base64ToFile(b64: string, name: string): File {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new File([bytes], name, { type: "application/pdf" });
}
