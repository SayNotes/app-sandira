"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type MouseEvent } from "react";
import { Loader2 } from "lucide-react";
import { errorMessage } from "@/lib/api/client";
import { useLaunchPractice } from "@/lib/api/hooks";
import { buttonClass } from "@/components/ui";

/**
 * Sekali tekan langsung masuk ke latihan terpandu. Tetap berupa tautan ke halaman latihan, jadi masih berfungsi
 * sebelum JavaScript siap atau saat dibuka di tab baru.
 */
export function PracticeButton() {
  const router = useRouter();
  const launchPractice = useLaunchPractice();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start(e: MouseEvent) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      router.push(await launchPractice());
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <>
      <Link href="/sandbox" onClick={start} aria-busy={busy} className={buttonClass("light", "lg")}>
        {busy ? (
          <>
            <Loader2 className="size-5 animate-spin" /> Menyiapkan latihan…
          </>
        ) : (
          "Coba latihan dulu"
        )}
      </Link>
      {error ? (
        <p role="alert" className="w-full text-base font-semibold text-white">
          {error}{" "}
          <a href="/sandbox" className="underline underline-offset-4">
            Buka halaman latihan
          </a>
        </p>
      ) : null}
    </>
  );
}
