import type { Metadata } from "next";
import { LoginView } from "@/components/pages/login";

export const metadata: Metadata = {
  title: "Masuk",
  description: "Masuk sebagai warga dengan kode suara keluarga (KK), atau sebagai perangkat desa, pengawas desa (BPD), dan pengurus desa dengan email.",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ token?: string | string[]; next?: string | string[]; cycleId?: string | string[]; butuh?: string | string[] }> }) {
  const { token, next, cycleId, butuh } = await searchParams;
  const initialCycle = typeof cycleId === "string" && /^[0-9a-f-]{36}$/i.test(cycleId) ? cycleId.toLowerCase() : null;
  const initial = typeof token === "string" && /^[A-Za-z0-9-]{4,40}$/.test(token) ? token.toUpperCase() : null;
  const safeNext = typeof next === "string" && next.startsWith("/") && !next.startsWith("//") ? next : null;
  return <LoginView initialToken={initial} initialCycle={initialCycle} next={safeNext} needsAdmin={butuh === "admin"} />;
}
