"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, Check, Loader2, MousePointerClick } from "lucide-react";
import { ROLE_LABELS, type SandboxRole } from "@sandira/shared/enums";
import { CASE_STUDIES } from "@sandira/seed-data/cases";
import { useQueryClient } from "@tanstack/react-query";
import { apiSend } from "@/lib/api/client";
import { launchSandbox, SANDBOX_ROLES, useLaunchPractice, useSession } from "@/lib/api/hooks";
import { CASE_PHOTOS, PHOTOS } from "@/lib/media";
import { formatNumber, formatRupiahShort } from "@/lib/format";
import { DemoLabel } from "@/components/demo-label";
import { Button, cx } from "@/components/ui";
import { ROLE_HINTS } from "@/components/app/cycle-shell";
import { useAction } from "@/components/app/kit";

export type CaseSlug = (typeof CASE_STUDIES)[number]["slug"];
type StartStage = "VOTING" | "LOCKED" | "DIFFED";

const STAGES: Array<{ key: StartStage; title: string; desc: string; role: SandboxRole }> = [
  { key: "VOTING", title: "Saat warga sedang memilih usulan", desc: "Coba bagikan 100 poin suara ke usulan penting, lalu kunci hasil suara warga.", role: "WARGA" },
  { key: "LOCKED", title: "Saat hasil suara warga sudah dikunci", desc: "Lanjutkan dengan mengunggah dokumen anggaran akhir desa (Excel/CSV) sebagai Perangkat Desa.", role: "PERANGKAT" },
  { key: "DIFFED", title: "Saat usulan dibandingkan dengan anggaran", desc: "Lihat langsung usulan mana yang berubah atau dicoret, isi alasan perubahan, lalu cetak Berita Acara.", role: "AUDITOR" },
];

/** Halaman pertama setelah simulasi siap: langsung ke pekerjaan utama tahap & peran yang dipilih. */
function startPath(stage: StartStage, role: SandboxRole): string {
  if (stage === "DIFFED") return "/diff";
  if (stage === "LOCKED") return role === "PERANGKAT" ? "/v2/unggah" : "/v1";
  return role === "WARGA" ? "/voting" : "";
}

export function SandboxView({ initialCase }: { initialCase: CaseSlug | null }) {
  const router = useRouter();
  const qc = useQueryClient();
  const { session, sandboxEnabled } = useSession();
  const { busy, run } = useAction();
  const launchPractice = useLaunchPractice();
  const [slug, setSlug] = useState<CaseSlug>(initialCase ?? "sukamaju-2026");
  const [stage, setStage] = useState<StartStage>("DIFFED");
  const [role, setRole] = useState<SandboxRole>("AUDITOR");
  const [progress, setProgress] = useState<string | null>(null);
  const existing = session.sandboxSessionId && session.caseSlug === slug && session.cycleId ? session.cycleId : null;
  const def = CASE_STUDIES.find((c) => c.slug === slug)!;

  /**
   * Server selalu menyalin studi kasus pada tahap VOTING. Tahap lanjut dicapai lewat
   * Route Handler yang sama dengan alur normal (kunci V1, commit draf sampel V2),
   * sehingga setiap langkah tetap tercatat di jejak audit.
   */
  const start = async () => {
    const cycleId = await run("start", async () => {
      setProgress("Menyiapkan contoh desa…");
      const launched = await launchSandbox(slug);
      const cid = launched.cycleId;
      if (stage !== "VOTING") {
        setProgress("Mengunci hasil suara warga…");
        await apiSend("POST", `/api/cycles/${cid}/lock-v1`);
      }
      if (stage === "DIFFED") {
        setProgress("Membandingkan usulan warga dengan anggaran akhir…");
        await apiSend("POST", `/api/cycles/${cid}/upload-v2`, { sample: true });
      }
      if (role !== "WARGA") {
        setProgress("Menyesuaikan peran Anda…");
        await apiSend("POST", "/api/sandbox/role", { role, cycleId: cid });
      }
      await qc.invalidateQueries();
      return cid;
    });
    setProgress(null);
    if (cycleId) router.push(`/c/${cycleId}${startPath(stage, role)}`);
  };

  /** Jalur tercepat: langsung ke latihan terpandu di desa contoh; peran dipilih di kotak pembukanya. */
  const practiceVoting = async () => {
    const path = await run("practice", launchPractice);
    if (path) router.push(path);
  };

  return (
    <div className="pb-32">
      <section className="relative isolate overflow-hidden bg-ink text-white">
        <Image src={PHOTOS.pemungutanSuara} alt="" fill preload sizes="100vw" className="-z-10 object-cover object-[50%_40%] opacity-55" />
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,#0b1f33_10%,rgb(11_31_51/0.55)_60%,rgb(11_31_51/0.2))]" />
        <div className="gutter grid gap-10 py-14 md:py-20 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <p className="flex items-center gap-2 text-xs font-semibold tracking-[0.16em] text-sky-300 uppercase">
              <MousePointerClick className="size-4" /> Mode Latihan &amp; Simulasi
            </p>
            <h1 className="mt-4 text-[clamp(2.5rem,6vw,5.5rem)] leading-[0.95] font-extrabold tracking-[-0.045em]">
              Coba langsung,
              <br />
              tanpa daftar akun.
            </h1>
            <DemoLabel className="mt-7 rounded-full bg-white px-3.5 py-1.5 text-sm text-ink" />
            <p className="mt-4 max-w-xl text-base text-white/80">Anda bebas menekan tombol apa saja tanpa takut mengubah data desa asli.</p>
            <Button variant="primary" size="lg" className="mt-6" onClick={() => void practiceVoting()} disabled={!!busy || !sandboxEnabled}>
              {busy === "practice" ? <Loader2 className="size-5 animate-spin" /> : null} Mulai latihan terpandu <ArrowRight className="size-5" />
            </Button>
            <p className="mt-3 text-base text-white/80">Atau atur sendiri desa, tahap, dan peran di bawah ini.</p>
          </div>
        </div>
      </section>

      <section className="gutter mt-10">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <StepTitle n={1} title="Pilih contoh desa" />
          <DemoLabel className="text-sm text-ink-soft" />
        </div>
        <div className="mt-5 grid gap-4 lg:grid-cols-3">
          {CASE_STUDIES.map((c) => {
            const active = c.slug === slug;
            const saved = session.sandboxSessionId && session.caseSlug === c.slug;
            return (
              <button
                key={c.slug}
                type="button"
                onClick={() => setSlug(c.slug)}
                aria-pressed={active}
                className={cx(
                  "group flex flex-col overflow-hidden rounded-[var(--radius-card)] border bg-white text-left transition",
                  active ? "border-sky ring-4 ring-sky/15" : "border-line hover:border-ink/25",
                )}
              >
                <div className="relative aspect-[16/9] w-full overflow-hidden">
                  <Image src={CASE_PHOTOS[c.slug]!} alt="" fill sizes="(min-width:1024px) 33vw, 100vw" className="object-cover transition duration-700 group-hover:scale-[1.03]" />
                  <span className="absolute top-3 left-3 rounded-full bg-white/90 px-3 py-1 text-xs font-bold tracking-wide text-ink">{c.badge}</span>
                  {active ? (
                    <span className="absolute top-3 right-3 flex size-8 items-center justify-center rounded-full bg-sky text-white">
                      <Check className="size-4" strokeWidth={3} />
                    </span>
                  ) : null}
                </div>
                <div className="flex flex-1 flex-col gap-3 p-5">
                  <div>
                    <p className="text-lg leading-tight font-bold">{c.region.name}</p>
                    <p className="text-xs text-muted">
                      {c.region.district}, {c.region.regency} · {c.year}
                    </p>
                  </div>
                  <p className="line-clamp-3 text-sm leading-relaxed text-ink-soft">{c.summary}</p>
                  <dl className="mt-auto grid grid-cols-3 gap-2 border-t border-line pt-3 text-xs">
                    <div>
                      <dt className="text-muted">Dana desa</dt>
                      <dd className="num font-bold">{formatRupiahShort(c.region.ceilingBudget)}</dd>
                    </div>
                    <div>
                      <dt className="text-muted">Usulan</dt>
                      <dd className="num font-bold">{c.proposalsV1.length}</dd>
                    </div>
                    <div>
                      <dt className="text-muted">Pemilih (KK)</dt>
                      <dd className="num font-bold">{formatNumber(c.simulatedBallotCount)}</dd>
                    </div>
                  </dl>
                  {saved ? <p className="text-xs font-semibold text-sky-700">Simulasi desa ini sedang aktif</p> : null}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <section className="gutter mt-12 grid gap-10 xl:grid-cols-2">
        <div>
          <StepTitle n={2} title="Pilih tahap yang ingin dilihat" />
          <div className="mt-5 grid gap-3">
            {STAGES.map((s) => (
              <button
                key={s.key}
                type="button"
                aria-pressed={stage === s.key}
                onClick={() => {
                  setStage(s.key);
                  setRole(s.role);
                }}
                className={cx(
                  "flex items-start gap-4 rounded-2xl border bg-white p-4 text-left transition",
                  stage === s.key ? "border-sky ring-4 ring-sky/15" : "border-line hover:border-ink/25",
                )}
              >
                <span className={cx("mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full ring-2", stage === s.key ? "bg-sky ring-sky" : "ring-line-strong")}>
                  {stage === s.key ? <span className="size-2 rounded-full bg-white" /> : null}
                </span>
                <span>
                  <span className="flex items-center gap-2 font-bold">
                    {s.title}
                  </span>
                  <span className="mt-0.5 block text-sm text-muted">{s.desc}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
        <div>
          <StepTitle n={3} title="Coba berperan sebagai" />
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {SANDBOX_ROLES.map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={role === r}
                onClick={() => setRole(r)}
                className={cx(
                  "flex flex-col gap-1 rounded-2xl border bg-white p-4 text-left transition",
                  role === r ? "border-sky ring-4 ring-sky/15" : "border-line hover:border-ink/25",
                  r === "PERANGKAT" && "sm:col-span-2",
                )}
              >
                <span className="flex items-center justify-between font-bold">
                  {ROLE_LABELS[r]}
                  {STAGES.find((s) => s.key === stage)?.role === r ? <span className="rounded-full bg-sky-50 px-2 py-0.5 text-xs font-bold text-sky-700 uppercase">disarankan</span> : null}
                </span>
                <span className="text-sm leading-snug text-muted">{ROLE_HINTS[r]}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      <div data-bottom-bar className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white">
        <div className="gutter flex flex-col items-start justify-between gap-3 py-3 sm:flex-row sm:py-4 sm:items-center">
          <p className="text-sm" aria-live="polite">
            {progress ? <b className="text-sky-700">{progress}</b> : <>
            <b>{def.region.name}</b> <span className="text-muted">· mulai</span> <b>{STAGES.find((s) => s.key === stage)?.title}</b>{" "}
            <span className="text-muted">· sebagai</span> <b>{ROLE_LABELS[role]}</b>
            </>}
          </p>
          <div className="flex flex-col-reverse gap-1 max-sm:w-full sm:flex-row sm:items-center sm:gap-2">
            {existing ? (
              <Link href={`/c/${existing}`} className="rounded-full px-4 py-2.5 text-center text-sm font-semibold text-sky-700 hover:bg-sky-50">
                Lanjutkan yang tersimpan
              </Link>
            ) : null}
            <Button variant="primary" size="lg" onClick={() => void start()} disabled={!!busy || !sandboxEnabled}>
              {busy ? <Loader2 className="size-4 animate-spin" /> : null}
              {existing ? "Ulangi simulasi baru" : "Mulai simulasi"} <ArrowRight className="size-4" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function StepTitle({ n, title }: { n: number; title: string }) {
  return (
    <h2 className="flex items-center gap-3 text-xl font-bold tracking-tight md:text-2xl">
      <span className="num flex size-8 items-center justify-center rounded-full bg-ink text-sm text-white">{n}</span>
      {title}
    </h2>
  );
}
