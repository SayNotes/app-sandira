export const DEFAULT_DEV_PEPPER = "sandira-dev-voter-token-pepper-32bytes-minimum";
export const DEFAULT_DEV_SESSION_SECRET = "sandira-dev-session-secret-minimum-32-bytes-long";

export function getSessionSecretBytes(): Uint8Array {
  const raw = process.env.SESSION_SECRET?.trim();
  const secret =
    raw && !raw.includes("replace-with") && raw.length >= 16
      ? raw
      : DEFAULT_DEV_SESSION_SECRET;
  return new TextEncoder().encode(secret);
}

export function getVoterTokenPepper(): string {
  const raw = process.env.VOTER_TOKEN_PEPPER?.trim();
  return raw && !raw.includes("replace-with") && raw.length >= 16
    ? raw
    : DEFAULT_DEV_PEPPER;
}

export function isSandboxEnabled(): boolean {
  const raw = process.env.SANDBOX_ENABLED?.trim().toLowerCase();
  if (!raw) return true;
  return raw === "true" || raw === "1" || raw === "yes";
}

export function getAppBaseUrl(request?: Request): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, "");
  }
  if (request) {
    const url = new URL(request.url);
    return `${url.protocol}//${url.host}`;
  }
  return "http://localhost:3000";
}
