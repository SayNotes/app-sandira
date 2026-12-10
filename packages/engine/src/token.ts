import { randomBytes } from "node:crypto";
import { VOTER_TOKEN_ALPHABET, VOTER_TOKEN_RAW_LENGTH } from "@sandira/shared";
import { hmacSha256Hex } from "./hash";

/**
 * Membangkitkan token pemilih 12 karakter acak kriptografis tanpa bias modulo
 * dari alfabet 31 karakter tanpa huruf ambigu (~59,45 bit entropi, Bagian 15.1).
 */
export function generateRawVoterToken(length: number = VOTER_TOKEN_RAW_LENGTH): string {
  const alphabetLen = VOTER_TOKEN_ALPHABET.length; // 31
  const maxValidByte = Math.floor(256 / alphabetLen) * alphabetLen; // 248
  const chars: string[] = [];

  while (chars.length < length) {
    const buf = randomBytes(length * 2);
    for (let i = 0; i < buf.length && chars.length < length; i++) {
      const byte = buf[i]!;
      if (byte < maxValidByte) {
        chars.push(VOTER_TOKEN_ALPHABET[byte % alphabetLen]!);
      }
    }
  }

  return chars.join("");
}

/**
 * Memformat token 12 karakter menjadi XXXX-XXXX-XXXX untuk kartu pemilih.
 */
export function formatVoterToken(rawOrFormatted: string): string {
  const clean = normalizeVoterTokenInput(rawOrFormatted);
  return `${clean.slice(0, 4)}-${clean.slice(4, 8)}-${clean.slice(8, 12)}`;
}

/**
 * Membersihkan spasi dan tanda hubung serta mengubah ke huruf besar.
 */
export function normalizeVoterTokenInput(input: string): string {
  return input.trim().toUpperCase().replace(/[\s-]+/g, "");
}

export function isValidVoterTokenFormat(input: string): boolean {
  const clean = normalizeVoterTokenInput(input);
  if (clean.length !== VOTER_TOKEN_RAW_LENGTH) {
    return false;
  }
  for (const ch of clean) {
    if (!VOTER_TOKEN_ALPHABET.includes(ch)) {
      return false;
    }
  }
  return true;
}

/**
 * Menghitung HMAC-SHA256(token_bersih, VOTER_TOKEN_PEPPER) untuk penyimpanan anonim di DB.
 */
export function hashVoterToken(token: string, pepper: string): string {
  if (!pepper || pepper.length < 16) {
    throw new Error("VOTER_TOKEN_PEPPER wajib diisi minimal 16 karakter.");
  }
  const clean = normalizeVoterTokenInput(token);
  return hmacSha256Hex(clean, pepper);
}
