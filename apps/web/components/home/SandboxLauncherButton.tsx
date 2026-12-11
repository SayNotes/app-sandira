"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { FlaskConical } from "lucide-react";
import { useToast } from "@/components/providers";
import { Button } from "@/components/ui/button";

export function SandboxLauncherButton({
  slug,
  label,
  variant = "primary",
  size = "md",
  className = "",
}: {
  slug: string;
  label: string;
  variant?: "primary" | "secondary";
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const router = useRouter();
  const { pushToast } = useToast();
  const [loading, setLoading] = React.useState(false);

  const handleLaunch = async () => {
    if (loading) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/sandbox/${slug}`, { method: "POST" });
      const json = (await res.json()) as {
        data?: { cycleId: string };
        error?: { message: string };
      };
      if (!res.ok || !json.data) {
        pushToast({
          tone: "error",
          title: "Gagal membuka Mode Sandbox",
          description: json.error?.message ?? "Silakan coba beberapa saat lagi.",
        });
        setLoading(false);
        return;
      }

      pushToast({
        tone: "success",
        title: "Sesi Sandbox siap digunakan",
        description:
          "Anda masuk sebagai Warga (100 kredit suara). Gunakan bilah atas untuk berganti peran kapan saja.",
      });
      router.push(`/c/${json.data.cycleId}/voting`);
      router.refresh();
    } catch {
      pushToast({
        tone: "error",
        title: "Gagal terhubung ke server",
        description: "Periksa koneksi lalu coba kembali.",
      });
      setLoading(false);
    }
  };

  return (
    <Button
      variant={variant}
      size={size}
      disabled={loading}
      onClick={handleLaunch}
      className={className}
    >
      <FlaskConical className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{loading ? "Menyiapkan studi kasus…" : label}</span>
    </Button>
  );
}
