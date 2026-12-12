"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, KeyRound, Loader2, Mail, Ticket } from "lucide-react";
import type { SessionIdentity } from "@sandira/shared";
import { ROLE_LABELS } from "@sandira/shared/enums";
import { DEMO_STAFF_ACCOUNTS, DEMO_VOTER_TOKENS } from "@sandira/seed-data/cases";
import { apiSend, errorMessage } from "@/lib/api/client";
import { useRegions } from "@/lib/api/hooks";
import { PHOTOS } from "@/lib/media";
import { Field, inputClass, inputLargeClass, cx } from "@/components/ui";
import { LogoMark } from "@/components/brand";

type Mode = "token" | "staff";

/** Prefiks token demo → nama wilayah, agar siklus terpilih otomatis saat token diklik. */
const TOKEN_PREFIX_REGION: Record<string, string> = { SKMJ: "Sukamaju", TMBG: "Tembalang", WNSR: "Wanasari" };

export function LoginView({ initialToken, initialCycle = null, next, needsAdmin = false }: { initialToken: string | null; initialCycle?: string | null; next?: string | null; needsAdmin?: boolean }) {
  const router = useRouter();
  const qc = useQueryClient();
  const regions = useRegions();
  const cycles = (regions.data?.cycles ?? []).filter((c) => c.status !== "DRAFT");
  const [mode, setMode] = useState<Mode>(needsAdmin ? "staff" : "token");
  const [token, setToken] = useState(initialToken ?? "");
  const [cycleId, setCycleId] = useState(initialCycle ?? "");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Pilih siklus otomatis dari prefiks token demo (mis. SKMJ → Desa Sukamaju).
  const cycleForToken = (t: string) => {
    const region = TOKEN_PREFIX_REGION[t.slice(0, 4)];
    return region ? cycles.find((c) => c.regionName.includes(region))?.id : undefined;
  };
  const applyToken = (t: string) => {
    setToken(t);
    const match = cycleForToken(t);
    if (match) setCycleId(match);
  };
  const firstCycle = cycles[0]?.id;
  useEffect(() => {
    if (cycleId || !firstCycle) return;
    const region = TOKEN_PREFIX_REGION[token.slice(0, 4)];
    const match = region ? (regions.data?.cycles ?? []).find((c) => c.regionName.includes(region))?.id : undefined;
    setCycleId(match ?? firstCycle);
  }, [cycleId, firstCycle, token, regions.data]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const out =
        mode === "token"
          ? await apiSend<{ session: SessionIdentity }>("POST", "/api/auth/token", { cycleId, token: token.trim() })
          : await apiSend<{ session: SessionIdentity }>("POST", "/api/auth/login", { email: email.trim(), password });
      await qc.invalidateQueries();
      const s = out.session;
      const safeNext = next && next.startsWith("/") && !next.startsWith("//") ? next : null;
      if (safeNext) router.push(safeNext);
      else if (s.role === "WARGA" && s.cycleId) router.push(`/c/${s.cycleId}`);
      else if (s.role === "ADMIN") router.push("/admin");
      else router.push(cycles[0] ? `/c/${cycles[0].id}` : "/");
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
      setLoading(false);
    }
  }

  return (
    <div className="grid min-h-svh lg:grid-cols-12">
      <aside className="relative isolate hidden overflow-hidden bg-ink text-white lg:col-span-7 lg:block">
        <Image src={PHOTOS.istanaGaruda} alt="" fill preload sizes="60vw" className="-z-10 object-cover object-[50%_40%]" />
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgb(11_31_51/0.25)_0%,rgb(11_31_51/0.1)_40%,rgb(11_31_51/0.9)_100%)]" />
        <div className="flex h-full flex-col justify-between p-10 xl:p-14">
          <Link href="/" className="flex items-center gap-3 font-bold tracking-tight">
            <LogoMark tone="light" /> Sandira
          </Link>
          <div>
            <p className="max-w-xl text-[clamp(2.25rem,3.6vw,3.75rem)] leading-[1] font-extrabold tracking-[-0.04em]">Satu keluarga, satu kartu kode, satu hak suara yang aman.</p>
            <ul className="mt-8 grid max-w-2xl gap-4 text-sm text-white/80 sm:grid-cols-3">
              <li className="border-t border-white/30 pt-3">Kartu kode suara dibagikan lewat ketua RT/RW untuk musyawarah tahun ini.</li>
              <li className="border-t border-white/30 pt-3">Perangkat desa, pengawas BPD, dan pengurus desa masuk memakai email petugas.</li>
              <li className="border-t border-white/30 pt-3">Warga umum bebas melihat hasil musyawarah tanpa perlu masuk akun.</li>
            </ul>
          </div>
        </div>
      </aside>

      <main className="gutter flex flex-col justify-center py-10 lg:col-span-5 lg:px-12 xl:px-16">
        <Link href="/" className="mb-10 flex items-center gap-2 text-sm font-semibold text-muted hover:text-ink">
          <ArrowLeft className="size-4" /> Beranda
        </Link>
        <p className="text-xs font-semibold tracking-[0.16em] text-sky-700 uppercase">Halaman Masuk</p>
        <h1 className="mt-2 text-4xl font-extrabold tracking-[-0.035em]">Silakan masuk</h1>

        {needsAdmin ? (
          <p className="mt-4 rounded-xl bg-sky-50 px-4 py-3 text-sm font-medium text-sky-900 ring-1 ring-sky/20">Halaman Pengurus Desa memerlukan akun pengurus utama (Admin). Silakan masuk memakai email pengurus.</p>
        ) : null}

        <div role="tablist" aria-label="Cara masuk" className="mt-8 grid grid-cols-2 rounded-full bg-cloud p-1 ring-1 ring-line">
          {(
            [
              { key: "token", label: "Kode Suara Warga", icon: Ticket },
              { key: "staff", label: "Akun Petugas Desa", icon: Mail },
            ] as const
          ).map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              role="tab"
              type="button"
              aria-selected={mode === key}
              onClick={() => {
                setMode(key);
                setError(null);
              }}
              className={cx("flex items-center justify-center gap-2 rounded-full py-2.5 text-sm font-semibold transition", mode === key ? "bg-white text-ink shadow-soft" : "text-muted hover:text-ink")}
            >
              <Icon className="size-4" /> {label}
            </button>
          ))}
        </div>

        <form onSubmit={submit} className="mt-6 flex flex-col gap-4">
          {mode === "token" ? (
            <>
            <Field label="Pilih desa / kelurahan" hint="Pilih desa dan tahun anggaran sesuai yang tertulis di kartu kode Anda.">
              <select required value={cycleId} onChange={(e) => setCycleId(e.target.value)} className={inputClass}>
                {cycles.length === 0 ? <option value="">Memuat daftar desa…</option> : null}
                {cycles.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.regionName} · Tahun {c.year}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Kode Suara Keluarga (KK)" hint="Ketik 12 huruf/angka yang tertera di kartu dari ketua RT/RW. Huruf besar atau kecil sama saja.">
              <input
                required
                autoComplete="one-time-code"
                value={token}
                onChange={(e) => applyToken(e.target.value.toUpperCase())}
                placeholder="XXXX-XXXX-XXXX"
                className={cx(inputLargeClass, "font-mono tracking-[0.12em]")}
              />
            </Field>
            </>
          ) : (
            <>
              <Field label="Email">
                <input required type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nama@desa.go.id" className={inputClass} />
              </Field>
              <Field label="Kata sandi">
                <input required type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} />
              </Field>
            </>
          )}
          {error ? <p className="rounded-xl bg-scarlet-50 px-4 py-3 text-sm font-medium text-scarlet-700">{error}</p> : null}
          <button
            type="submit"
            disabled={loading || (mode === "token" && !cycleId)}
            className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-scarlet px-6 text-sm font-semibold text-white transition hover:bg-scarlet-600 disabled:opacity-60"
          >
            {loading ? <Loader2 className="size-4 animate-spin" /> : <KeyRound className="size-4" />}
            Masuk
            <ArrowRight className="size-4" />
          </button>
        </form>

        <div className="mt-8 rounded-2xl border border-dashed border-line-strong bg-white p-5">
          <p className="text-sm font-bold">Contoh kode &amp; akun untuk latihan</p>
          {mode === "token" ? (
            <>
              <p className="mt-1 text-xs text-muted">Tekan salah satu kode contoh di bawah ini untuk mengisi otomatis.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {Object.values(DEMO_VOTER_TOKENS)
                  .flat()
                  .map((t) => (
                    <button key={t} type="button" onClick={() => applyToken(t)} className="rounded-lg bg-cloud px-2.5 py-1.5 font-mono text-xs font-semibold ring-1 ring-line hover:ring-sky">
                      {t}
                    </button>
                  ))}
              </div>
            </>
          ) : (
            <>
              <p className="mt-1 text-xs text-muted">Tekan salah satu akun petugas contoh di bawah ini untuk mengisi otomatis.</p>
              <div className="mt-3 grid gap-2">
                {DEMO_STAFF_ACCOUNTS.map((a) => (
                  <button
                    key={a.email}
                    type="button"
                    onClick={() => {
                      setEmail(a.email);
                      setPassword(a.passwordPlain);
                    }}
                    className="flex items-center justify-between rounded-xl bg-cloud px-3 py-2 text-left text-xs ring-1 ring-line hover:ring-sky"
                  >
                    <span className="font-mono font-semibold">{a.email}</span>
                    <span className="text-muted">{ROLE_LABELS[a.role]}</span>
                  </button>
                ))}
              </div>
            </>
          )}
          <p className="mt-4 text-xs text-muted">
            Ingin mencoba langsung tanpa kode atau kata sandi?{" "}
            <Link href="/sandbox" className="font-semibold text-sky-700 hover:underline">
              Buka Simulasi Desa
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
