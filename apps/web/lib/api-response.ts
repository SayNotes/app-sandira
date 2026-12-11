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

export function extractClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return request.headers.get("x-real-ip")?.trim() || "local";
}
