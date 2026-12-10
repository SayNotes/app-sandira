/**
 * SHA-256 lewat Web Crypto (browser & Node >= 20). Hasil heksadesimal kecil 64 karakter,
 * identik dengan `sha256Hex` di @sandira/engine (node:crypto).
 */
export async function sha256Hex(input: string | ArrayBuffer | Uint8Array): Promise<string> {
  const data: BufferSource =
    typeof input === "string" ? new TextEncoder().encode(input) : (input as BufferSource);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** ID acak pendek untuk entitas demo (bukan untuk keamanan). */
export function randomId(prefix: string): string {
  const bytes = new Uint8Array(6);
  globalThis.crypto.getRandomValues(bytes);
  return `${prefix}-${Array.from(bytes, (b) => b.toString(36).padStart(2, "0")).join("").slice(0, 10)}`;
}
