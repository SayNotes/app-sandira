import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { SandiraError } from "@sandira/shared";

const LOCAL_STORAGE_ROOT = resolve(process.cwd(), "../../.data/storage");

function getSupabaseStorageClient() {
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (
    !url ||
    !key ||
    url.includes("projectref") ||
    key.includes("replace-with")
  ) {
    return null;
  }
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function savePrivateObject(
  bucket: "imports" | "reports",
  objectPath: string,
  content: Buffer,
  contentType: string,
): Promise<string> {
  const supabase = getSupabaseStorageClient();
  if (supabase) {
    const { error } = await supabase.storage
      .from(bucket)
      .upload(objectPath, content, { contentType, upsert: true });
    if (error) {
      throw new SandiraError(
        "INTERNAL_ERROR",
        `Gagal menyimpan berkas ke penyimpanan privat (${error.message}).`,
      );
    }
    return `${bucket}/${objectPath}`;
  }

  const safeRel = objectPath.replace(/\.\./g, "");
  const fullPath = resolve(LOCAL_STORAGE_ROOT, bucket, safeRel);
  mkdirSync(dirname(fullPath), { recursive: true });
  writeFileSync(fullPath, content);
  return `${bucket}/${safeRel}`;
}

export async function readPrivateObject(
  bucket: "imports" | "reports",
  objectPath: string,
): Promise<Buffer> {
  const supabase = getSupabaseStorageClient();
  if (supabase) {
    const { data, error } = await supabase.storage.from(bucket).download(objectPath);
    if (error || !data) {
      throw new SandiraError("NOT_FOUND", "Berkas unggahan tidak ditemukan atau telah kedaluwarsa.");
    }
    const arr = await data.arrayBuffer();
    return Buffer.from(arr);
  }

  const safeRel = objectPath.replace(/\.\./g, "");
  const fullPath = resolve(LOCAL_STORAGE_ROOT, bucket, safeRel);
  try {
    return readFileSync(fullPath);
  } catch {
    throw new SandiraError("NOT_FOUND", "Berkas unggahan tidak ditemukan di server.");
  }
}
