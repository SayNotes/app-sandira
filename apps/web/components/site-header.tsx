"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut } from "lucide-react";
import { ROLE_LABELS } from "@sandira/shared/enums";
import { demo, useSession } from "@/lib/demo/store";
import { IndonesiaFlag, MenuButton } from "./site-menu";
import { cx } from "./ui";

const NAV = [
  { href: "/sandbox", label: "Sandbox" },
  { href: "/c/sukamaju-2026", label: "Studi Kasus" },
  { href: "/verifikasi/laporan", label: "Verifikasi" },
  { href: "/admin", label: "Admin" },
];

/** Header terang untuk halaman di luar ruang siklus (sandbox, admin, verifikasi). */
export function SiteHeader() {
  const pathname = usePathname();
  const { role, name, hydrated } = useSession();
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white/90 backdrop-blur-xl print:hidden">
      <div className="gutter flex h-16 items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-2.5 font-bold tracking-tight">
          <IndonesiaFlag /> Sandira
        </Link>
        <nav className="hidden items-center gap-1 md:flex" aria-label="Menu utama">
          {NAV.map((n) => {
            const active = pathname === n.href || pathname.startsWith(`${n.href}/`);
            return (
              <Link
                key={n.href}
                href={n.href}
                aria-current={active ? "page" : undefined}
                className={cx("rounded-full px-4 py-2 text-sm font-semibold transition", active ? "bg-ink text-white" : "text-muted hover:text-ink")}
              >
                {n.label}
              </Link>
            );
          })}
        </nav>
        <div className="flex items-center gap-2">
          {hydrated && role !== "PUBLIK" ? (
            <div className="hidden items-center gap-2 rounded-full border border-line py-1 pr-1 pl-3 text-xs sm:flex">
              <span className="max-w-[180px] truncate font-semibold">{name}</span>
              <span className="rounded-full bg-sky-50 px-2 py-1 font-semibold text-sky-800">{ROLE_LABELS[role]}</span>
              <button type="button" onClick={() => demo.logout()} aria-label="Keluar" title="Keluar" className="flex size-7 items-center justify-center rounded-full hover:bg-cloud">
                <LogOut className="size-3.5" />
              </button>
            </div>
          ) : (
            <Link href="/masuk" className="hidden rounded-full border border-line-strong px-4 py-2 text-sm font-semibold hover:border-ink/40 sm:block">
              Masuk
            </Link>
          )}
          <MenuButton tone="dark" />
        </div>
      </div>
    </header>
  );
}
