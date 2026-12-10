"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { ArrowRight, Lock, Play, Plus, Printer, ShieldCheck, Trash2, UserCog } from "lucide-react";
import { CYCLE_STATUSES, type RegionType } from "@sandira/shared/enums";
import { CASE_STUDIES, DEMO_VOTER_TOKENS } from "@sandira/seed-data/cases";
import { demo, useDemo } from "@/lib/demo/store";
import type { DemoCycle, DemoRegion } from "@/lib/demo/types";
import { CASE_PHOTOS, PHOTOS } from "@/lib/media";
import { formatDateTime, formatRupiah, formatRupiahShort } from "@/lib/format";
import { Button, ButtonLink, Card, CycleBadge, Field, inputClass, cx } from "@/components/ui";
import { IndonesiaFlag } from "@/components/site-menu";
import { EmptyState, useAction } from "@/components/app/kit";

export function AdminView() {
  const router = useRouter();
  const { cycles, session, hydrated } = useDemo();
  const { busy, run } = useAction();
  const list = Object.values(cycles).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const missingCases = CASE_STUDIES.filter((c) => !cycles[c.slug]);
  const [tokenCycle, setTokenCycle] = useState<string>("sukamaju-2026");
  const [redirecting, setRedirecting] = useState(false);

  if (!hydrated) return <div className="gutter py-24 text-center text-muted">Memuat panel…</div>;
  if (redirecting) return <div className="gutter py-24 text-center text-muted">Membuka siklus baru…</div>;

  if (session.role !== "ADMIN") {
    return (
      <section className="relative isolate overflow-hidden">
        <Image src={PHOTOS.kemenko} alt="" fill sizes="100vw" className="-z-10 object-cover opacity-20" />
        <div className="gutter flex min-h-[70svh] flex-col items-center justify-center py-20 text-center">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-ink text-white">
            <UserCog className="size-7" />
          </span>
          <h1 className="mt-6 text-4xl font-extrabold tracking-[-0.035em]">Panel ini khusus Admin desa</h1>
          <p className="mt-3 max-w-lg text-muted">Admin membuat siklus anggaran, menjalankan tahapnya sesuai urutan, dan mencetak kartu token KK. Di sandbox, Anda bisa langsung berganti peran.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button variant="primary" size="lg" onClick={() => demo.setRole("ADMIN")}>
              Ganti ke Admin
            </Button>
            <ButtonLink href="/masuk" variant="outline" size="lg">
              Masuk dengan email staf
            </ButtonLink>
          </div>
        </div>
      </section>
    );
  }

  const counts = {
    total: list.length,
    voting: list.filter((c) => c.status === "VOTING").length,
    published: list.filter((c) => c.status === "PUBLISHED").length,
  };

  return (
    <>
      <header className="gutter border-b border-line bg-white pt-10 pb-8 print:hidden">
        <p className="text-xs font-semibold tracking-[0.16em] text-sky-700 uppercase">Panel admin · F-03</p>
        <div className="mt-2 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <h1 className="text-[clamp(2rem,4vw,3.25rem)] leading-[1.02] font-extrabold tracking-[-0.04em]">Siklus anggaran desa</h1>
          <dl className="flex gap-8">
            {[
              { k: "Siklus", v: counts.total },
              { k: "Voting berjalan", v: counts.voting },
              { k: "Terbit", v: counts.published },
            ].map((s) => (
              <div key={s.k}>
                <dt className="text-xs text-muted">{s.k}</dt>
                <dd className="num text-3xl font-bold">{s.v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </header>

      <div className="gutter grid grid-cols-1 gap-8 py-8 xl:grid-cols-12 print:block print:p-0">
        <section className="flex flex-col gap-4 xl:col-span-8 print:hidden">
          <h2 className="text-lg font-bold">Semua siklus</h2>
          {list.length === 0 ? (
            <EmptyState icon={ShieldCheck} title="Belum ada siklus di browser ini">
              Muat studi kasus atau buat siklus baru di panel kanan.
            </EmptyState>
          ) : (
            list.map((c) => <CycleRow key={c.id} cycle={c} busy={!!busy} run={run} />)
          )}
          {missingCases.length > 0 ? (
            <Card className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-muted">Studi kasus yang belum dimuat: {missingCases.map((c) => c.region.name).join(", ")}</p>
              <div className="flex flex-wrap gap-2">
                {missingCases.map((c) => (
                  <Button key={c.slug} variant="outline" size="sm" disabled={!!busy} onClick={() => run(`load-${c.slug}`, () => demo.startSandbox(c.slug, "DRAFT", "ADMIN"), `${c.region.name} dimuat dari tahap DRAFT.`)}>
                    <Plus className="size-3.5" /> {c.region.name.replace(/^(Desa|Kelurahan) /, "")}
                  </Button>
                ))}
              </div>
            </Card>
          ) : null}
        </section>

        <aside className="xl:col-span-4 print:hidden">
          <CreateCycleForm
            busy={busy === "create"}
            onCreate={async (region, year) => {
              const c = await run("create", () => demo.createCycle(region, year), "Siklus dibuat. Lanjutkan dengan mengisi usulan Musrenbang.");
              if (c) {
                setRedirecting(true);
                demo.setRole("PERANGKAT");
                router.push(`/c/${c.id}/usulan`);
              }
            }}
          />
        </aside>

        <section className="xl:col-span-12">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end print:hidden">
            <div>
              <h2 className="text-lg font-bold">Kartu token KK</h2>
              <p className="text-sm text-muted">Satu kartu untuk satu kepala keluarga. QR membuka halaman masuk dengan token terisi.</p>
            </div>
            <div className="flex gap-2">
              <select value={tokenCycle} onChange={(e) => setTokenCycle(e.target.value)} className={cx(inputClass, "sm:w-64")} aria-label="Pilih siklus untuk kartu token">
                {CASE_STUDIES.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.region.name} {c.year}
                  </option>
                ))}
              </select>
              <Button variant="dark" onClick={() => window.print()}>
                <Printer className="size-4" /> Cetak
              </Button>
            </div>
          </div>
          <TokenCards slug={tokenCycle as keyof typeof DEMO_VOTER_TOKENS} />
          <p className="mt-3 text-xs text-muted print:hidden">Token untuk siklus buatan sendiri diterbitkan server setelah backend Fase 3 aktif. Di sandbox, gunakan token studi kasus.</p>
        </section>
      </div>
    </>
  );
}

type NextAction =
  | { label: string; icon: typeof Play; kind: "open" | "lock"; href?: never }
  | { label: string; href: string };

function nextAction(c: DemoCycle): NextAction {
  switch (c.status) {
    case "DRAFT":
      return { label: "Buka voting", icon: Play, kind: "open" };
    case "VOTING":
      return { label: "Kunci Commit V1", icon: Lock, kind: "lock" };
    case "LOCKED":
      return { label: "Menunggu unggahan V2", href: `/c/${c.id}/v2/unggah` };
    case "DIFFED":
      return { label: "Terbitkan Berita Acara", href: `/c/${c.id}/laporan` };
    case "PUBLISHED":
      return { label: "Lihat Berita Acara", href: `/c/${c.id}/laporan` };
  }
}

function CycleRow({ cycle, busy, run }: { cycle: DemoCycle; busy: boolean; run: ReturnType<typeof useAction>["run"] }) {
  const idx = CYCLE_STATUSES.indexOf(cycle.status);
  const action = nextAction(cycle);
  const photo = (cycle.caseSlug && CASE_PHOTOS[cycle.caseSlug]) || PHOTOS.trem;
  return (
    <Card className="grid gap-4 overflow-hidden p-0 md:grid-cols-[180px_1fr]">
      <div className="relative hidden md:block">
        <Image src={photo} alt="" fill sizes="180px" className="object-cover" />
      </div>
      <div className="flex flex-col gap-4 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <Link href={`/c/${cycle.id}`} className="text-lg font-bold hover:underline">
              {cycle.region.name} · {cycle.year}
            </Link>
            <p className="text-xs text-muted">
              {cycle.region.district}, {cycle.region.regency} · pagu {formatRupiahShort(cycle.region.ceilingBudget)} · diperbarui {formatDateTime(cycle.updatedAt)}
            </p>
          </div>
          <CycleBadge status={cycle.status} />
        </div>
        <div className="flex gap-1" aria-label={`Tahap ${idx + 1} dari ${CYCLE_STATUSES.length}`}>
          {CYCLE_STATUSES.map((s, i) => (
            <span key={s} className={cx("h-1.5 flex-1 rounded-full", i <= idx ? "bg-sky" : "bg-line")} title={s} />
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {action.href !== undefined ? (
            <ButtonLink href={action.href} variant="outline" size="sm">
              {action.label} <ArrowRight className="size-3.5" />
            </ButtonLink>
          ) : (
            <Button
              variant="sky"
              size="sm"
              disabled={busy}
              onClick={() => {
                if (action.kind === "open") void run("open", () => demo.openVoting(cycle.id), `Voting ${cycle.region.name} dibuka.`);
                else if (window.confirm("Kunci hasil voting menjadi Commit V1? Tindakan ini tidak bisa dibatalkan.")) void run("lock", () => demo.lockV1(cycle.id), "Commit V1 dikunci.");
              }}
            >
              <action.icon className="size-3.5" /> {action.label}
            </Button>
          )}
          <ButtonLink href={`/c/${cycle.id}`} variant="ghost" size="sm">
            Buka siklus
          </ButtonLink>
          <button
            type="button"
            onClick={() => {
              if (window.confirm(`Hapus siklus ${cycle.region.name} ${cycle.year} dari browser ini?`)) demo.deleteCycle(cycle.id);
            }}
            className="ml-auto flex size-9 items-center justify-center rounded-full text-muted ring-1 ring-line hover:bg-scarlet-50 hover:text-scarlet-700"
            aria-label={`Hapus ${cycle.region.name}`}
          >
            <Trash2 className="size-4" />
          </button>
        </div>
      </div>
    </Card>
  );
}

function CreateCycleForm({ onCreate, busy }: { onCreate: (region: DemoRegion, year: number) => void; busy: boolean }) {
  const [form, setForm] = useState({ name: "", type: "DESA" as RegionType, district: "", regency: "", ceiling: "", year: "2027" });
  const set = (k: keyof typeof form, v: string) => setForm((f) => ({ ...f, [k]: v }));
  const ceiling = Number(form.ceiling.replace(/\D/g, "")) || 0;
  return (
    <Card className="p-6 xl:sticky xl:top-24">
      <h2 className="text-lg font-bold">Buat siklus baru</h2>
      <p className="mt-1 text-sm text-muted">Siklus dimulai dari DRAFT. Status hanya bisa maju berurutan: DRAFT → VOTING → LOCKED → DIFFED → PUBLISHED.</p>
      <form
        className="mt-5 flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          const prefix = form.type === "DESA" ? "Desa" : "Kelurahan";
          const name = form.name.trim().replace(/^(desa|kelurahan)\s+/i, "");
          onCreate({ name: `${prefix} ${name}`, type: form.type, district: form.district.trim(), regency: form.regency.trim(), ceilingBudget: ceiling }, Number(form.year));
        }}
      >
        <div className="grid grid-cols-[8rem_1fr] gap-3">
          <Field label="Jenis">
            <select value={form.type} onChange={(e) => set("type", e.target.value)} className={inputClass}>
              <option value="DESA">Desa</option>
              <option value="KELURAHAN">Kelurahan</option>
            </select>
          </Field>
          <Field label="Nama wilayah">
            <input required minLength={3} value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="Mekarsari" className={inputClass} />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Kecamatan">
            <input required value={form.district} onChange={(e) => set("district", e.target.value)} placeholder="Kec. Cibeber" className={inputClass} />
          </Field>
          <Field label="Kabupaten/Kota">
            <input required value={form.regency} onChange={(e) => set("regency", e.target.value)} placeholder="Kab. Cianjur" className={inputClass} />
          </Field>
        </div>
        <div className="grid grid-cols-[1fr_7rem] gap-3">
          <Field label="Pagu indikatif (Rp)" hint={ceiling > 0 ? formatRupiah(ceiling) : "Angka saja."}>
            <input required inputMode="numeric" value={form.ceiling} onChange={(e) => set("ceiling", e.target.value.replace(/\D/g, ""))} placeholder="1250000000" className={cx(inputClass, "num")} />
          </Field>
          <Field label="Tahun">
            <input required inputMode="numeric" value={form.year} onChange={(e) => set("year", e.target.value.replace(/\D/g, "").slice(0, 4))} className={cx(inputClass, "num")} />
          </Field>
        </div>
        <button
          type="submit"
          disabled={busy || ceiling <= 0 || Number(form.year) < 2024}
          className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-scarlet px-6 text-sm font-semibold text-white transition hover:bg-scarlet-600 disabled:opacity-50"
        >
          <Plus className="size-4" /> Buat siklus
        </button>
      </form>
    </Card>
  );
}

function TokenCards({ slug }: { slug: keyof typeof DEMO_VOTER_TOKENS }) {
  const def = CASE_STUDIES.find((c) => c.slug === slug)!;
  const tokens = DEMO_VOTER_TOKENS[slug];
  const [qrs, setQrs] = useState<Record<string, string>>({});
  useEffect(() => {
    let alive = true;
    void Promise.all(
      tokens.map(async (t) => [t, await QRCode.toDataURL(`${window.location.origin}/masuk?token=${encodeURIComponent(t)}`, { margin: 0, width: 200, color: { dark: "#0b1f33", light: "#ffffff" } })] as const),
    ).then((pairs) => alive && setQrs(Object.fromEntries(pairs)));
    return () => {
      alive = false;
    };
  }, [tokens]);

  return (
    <div className="print-sheet mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3 print:grid-cols-2 print:gap-[6mm] print:p-[12mm]">
      {tokens.map((t) => (
        <div key={t} className="relative flex break-inside-avoid overflow-hidden rounded-2xl border border-line bg-white">
          <div className="w-2 shrink-0 bg-sky" />
          <div className="flex flex-1 items-center gap-4 p-5">
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 text-[11px] font-bold tracking-[0.12em] text-muted uppercase">
                <IndonesiaFlag /> Kartu token KK
              </p>
              <p className="mt-2 text-sm font-semibold">
                {def.region.name} · Musrenbang {def.year}
              </p>
              <p className="mt-3 font-mono text-xl font-bold tracking-[0.12em]">{t}</p>
              <p className="mt-2 text-[11px] leading-snug text-muted">Masuk di /masuk, pilih Token Warga. Berlaku satu kali untuk satu KK. Jangan dibagikan.</p>
            </div>
            <div className="size-24 shrink-0 rounded-lg border border-line p-1.5">
              {qrs[t] ? <img src={qrs[t]} alt={`QR masuk untuk token ${t}`} className="size-full" /> : null}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
