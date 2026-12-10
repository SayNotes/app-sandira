import type { Metadata } from "next";
import { LoginView } from "@/components/pages/login";

export const metadata: Metadata = {
  title: "Masuk",
  description: "Masuk sebagai warga dengan token KK, atau sebagai perangkat desa, auditor BPD, dan admin dengan email staf.",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ token?: string | string[] }> }) {
  const { token } = await searchParams;
  const initial = typeof token === "string" && /^[A-Za-z0-9-]{4,40}$/.test(token) ? token.toUpperCase() : null;
  return <LoginView initialToken={initial} />;
}
