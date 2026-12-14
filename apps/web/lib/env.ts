export const DEFAULT_DEV_PEPPER = "sandira-dev-voter-token-pepper-32bytes-minimum";
export const DEFAULT_DEV_SESSION_SECRET = "sandira-dev-session-secret-minimum-32-bytes-long";

const MIN_SECRET_LENGTH = 32;

/**
 * Produksi = server berjalan dengan NODE_ENV=production, KECUALI saat `next build`
 * (fase build tidak menerima permintaan pengguna dan CI tidak memiliki kunci rahasia).
 */
export function isProductionRuntime(): boolean {
  return (
    process.env.NODE_ENV === "production" &&
    process.env.NEXT_PHASE !== "phase-production-build"
  );
}

function isUsableSecret(raw: string | undefined): raw is string {
  return Boolean(raw && !raw.includes("replace-with") && raw.length >= MIN_SECRET_LENGTH);
}

/**
 * Membaca kunci rahasia dari env. Di produksi, kunci yang kosong/placeholder/terlalu pendek
 * membuat server menolak bekerja agar tidak diam-diam memakai kunci contoh yang ada di repositori
 * (siapa pun yang membaca kode bisa memalsukan sesi Admin dengan kunci contoh itu).
 */
function resolveSecret(name: string, devFallback: string): string {
  const raw = process.env[name]?.trim();
  if (isUsableSecret(raw)) return raw;
  if (isProductionRuntime()) {
    throw new Error(
      `[Sandira] ${name} wajib diisi minimal ${MIN_SECRET_LENGTH} karakter acak di produksi ` +
        `(buat dengan: openssl rand -base64 48). Server sengaja menolak memakai kunci contoh.`,
    );
  }
  return devFallback;
}

export function getSessionSecretBytes(): Uint8Array {
  return new TextEncoder().encode(resolveSecret("SESSION_SECRET", DEFAULT_DEV_SESSION_SECRET));
}

export function getVoterTokenPepper(): string {
  return resolveSecret("VOTER_TOKEN_PEPPER", DEFAULT_DEV_PEPPER);
}

/**
 * Kunci endpoint cron. Mengembalikan null bila tidak diset di luar produksi (endpoint terbuka
 * untuk pengembangan lokal); di produksi wajib diisi.
 */
export function getCronSecret(): string | null {
  const raw = process.env.CRON_SECRET?.trim();
  if (raw && !raw.includes("replace-with")) return raw;
  if (isProductionRuntime()) {
    throw new Error("[Sandira] CRON_SECRET wajib diisi di produksi untuk melindungi /api/cron/cleanup.");
  }
  return null;
}

/**
 * Seed otomatis (akun demo + 3 contoh desa) hanya berjalan bila:
 * - SEED_DEMO="true" (misalnya server demo untuk juri), atau
 * - bukan produksi dan SEED_DEMO tidak disetel "false".
 */
export function isDemoSeedEnabled(): boolean {
  const raw = process.env.SEED_DEMO?.trim().toLowerCase();
  if (raw === "true" || raw === "1" || raw === "yes") return true;
  if (raw === "false" || raw === "0" || raw === "no") return false;
  return !isProductionRuntime();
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
