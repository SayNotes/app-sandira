import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { SandiraError } from "@sandira/shared";

export function apiOk<T>(data: T, status = 200): NextResponse {
  return NextResponse.json({ data }, { status });
}

export function apiError(err: unknown): NextResponse {
  if (err instanceof SandiraError) {
    return NextResponse.json(err.toResponseBody(), { status: err.status });
  }

  if (err instanceof ZodError) {
    const firstIssue = err.issues[0];
    const message =
      firstIssue?.message ?? "Data yang dikirimkan belum sesuai format yang diminta.";
    const fieldErrors: Record<string, string[]> = {};
    for (const issue of err.issues) {
      const key = issue.path.join(".") || "_root";
      if (!fieldErrors[key]) fieldErrors[key] = [];
      fieldErrors[key]!.push(issue.message);
    }

    const wrapped = new SandiraError("VALIDATION_ERROR", message, {
      fields: fieldErrors,
    });
    return NextResponse.json(wrapped.toResponseBody(), { status: wrapped.status });
  }

  console.error("[Sandira API Error]", err);
  const internal = new SandiraError("INTERNAL_ERROR");
  return NextResponse.json(internal.toResponseBody(), { status: internal.status });
}

/**
 * Memeriksa header Origin pada metode mutasi (POST/PATCH/PUT/DELETE) untuk mencegah CSRF (Bagian 15.2).
 */
export function assertSameOrigin(request: Request): void {
  const method = request.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return;
  }

  const origin = request.headers.get("origin");
  if (!origin) {
    // Request non-browser (misal pengujian server/curl tanpa cookie browser) tidak mengirim Origin
    return;
  }

  const host =
    request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!host) return;

  try {
    const originHost = new URL(origin).host;
    if (originHost !== host) {
      throw new SandiraError(
        "FORBIDDEN_ROLE",
        "Permintaan lintas-asal (Origin) ditolak demi keamanan sesi.",
      );
    }
  } catch (err) {
    if (err instanceof SandiraError) throw err;
    throw new SandiraError("FORBIDDEN_ROLE", "Header Origin tidak valid.");
  }
}

/**
 * IP klien untuk kunci rate limit.
 *
 * Entri PALING KIRI x-forwarded-for bisa diisi bebas oleh klien, jadi mengambilnya membuat rate
 * limit bisa dilewati hanya dengan mengganti header tiap permintaan. Proxy (Vercel, Nginx, Render,
 * Railway, dll.) MENAMBAHKAN IP lawan bicaranya di ujung KANAN, sehingga entri paling kanan adalah
 * nilai yang ditulis proxy terdekat dan tidak bisa dipalsukan klien. (Vercel bahkan menimpa seluruh
 * header ini dengan IP klien asli.)
 */
export function extractClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const hops = forwarded
      .split(",")
      .map((h) => h.trim())
      .filter(Boolean);
    const nearest = hops[hops.length - 1];
    if (nearest) return nearest.slice(0, 64);
  }
  return request.headers.get("x-real-ip")?.trim().slice(0, 64) || "local";
}
