/*
 * Klien HTTP untuk Route Handlers Sandira. Semua respons berbentuk
 * { data } atau { error: { code, message, details } } (AGENTS.md bagian 5).
 */

export class ApiError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly status: number,
    readonly fields?: Record<string, string[]>,
  ) {
    super(message);
  }
}

type Body = Record<string, unknown> | unknown[];

async function parse<T>(res: Response): Promise<T> {
  const text = await res.text();
  let json: unknown = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    /* bukan JSON */
  }
  if (!res.ok) {
    const err = (json as { error?: { code?: string; message?: string; details?: { fields?: Record<string, string[]> } } } | null)?.error;
    throw new ApiError(
      err?.message ?? "Server sedang mengalami kendala. Coba lagi sebentar lagi.",
      err?.code ?? "INTERNAL_ERROR",
      res.status,
      err?.details?.fields,
    );
  }
  return (json as { data: T }).data;
}

export async function apiGet<T>(path: string): Promise<T> {
  return parse<T>(await fetch(path, { credentials: "same-origin", cache: "no-store" }));
}

export async function apiSend<T>(method: "POST" | "PATCH" | "DELETE", path: string, body?: Body): Promise<T> {
  return parse<T>(
    await fetch(path, {
      method,
      credentials: "same-origin",
      headers: body === undefined ? undefined : { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  );
}

export async function apiForm<T>(path: string, form: FormData): Promise<T> {
  return parse<T>(await fetch(path, { method: "POST", credentials: "same-origin", body: form }));
}

/** Unduh berkas (PDF/CSV) dari respons POST/GET. */
export async function apiDownload(path: string, fileName: string, init?: { method?: "GET" | "POST"; body?: Body }) {
  const res = await fetch(path, {
    method: init?.method ?? "GET",
    credentials: "same-origin",
    headers: init?.body ? { "content-type": "application/json" } : undefined,
    body: init?.body ? JSON.stringify(init.body) : undefined,
  });
  if (!res.ok) await parse(res);
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function errorMessage(err: unknown): string {
  if (err instanceof Error && err.message) return err.message;
  return "Terjadi kendala. Coba lagi.";
}
