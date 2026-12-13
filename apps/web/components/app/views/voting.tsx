"use client";

import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { ArrowRight, BadgeCheck, Check, CheckCircle2, Loader2, Minus, Plus, Receipt, RotateCcw, Trophy } from "lucide-react";
import { CATEGORY_LABELS } from "@sandira/shared/enums";
import { MAX_VOTES_PER_PROPOSAL } from "@sandira/shared/constants";
import { rankProposals } from "@sandira/engine/qv";
import { apiSend } from "@/lib/api/client";
import { useBallot, useProposals } from "@/lib/api/hooks";
import { formatDateTime, formatRupiahShort } from "@/lib/format";
import { Button, ButtonLink, Card, cx } from "@/components/ui";
import { useCycleCtx } from "../cycle-shell";
import { Drawer, HashBadge, Notice, PageHeader, RoleGate, useAction } from "../kit";

export function VotingView() {
  const { id, cycle, role, can, isSandbox, refresh } = useCycleCtx();
  const { busy, run } = useAction();
  const proposalsQ = useProposals(id);
  const proposals = useMemo(() => proposalsQ.data ?? [], [proposalsQ.data]);
  const isWarga = role === "WARGA";
  const ballotQ = useBallot(id, isWarga);
  const ballot = ballotQ.data ?? null;
  const saved = useMemo<Record<string, number>>(
    () => Object.fromEntries((ballot?.allocations ?? []).map((a) => [a.proposalId, a.votes])),
    [ballot],
  );
  const [alloc, setAlloc] = useState<Record<string, number>>(saved);
  const [savedRef, setSavedRef] = useState(saved);
  if (saved !== savedRef) {
    setSavedRef(saved);
    setAlloc(saved);
  }

  // null = tertutup; "check" = periksa ulang sebelum simpan; "done" = berhasil tersimpan.
  const [panel, setPanel] = useState<null | "check" | "done">(null);
  const closePanel = useCallback(() => setPanel(null), []);

  const open = cycle.status === "VOTING";
  const canVote = open && can("vote") && !ballotQ.isPending;
  const quota = cycle.creditQuota;
  const used = creditsUsed(alloc);
  const remaining = quota - used;
  const dirty = JSON.stringify(normalize(alloc)) !== JSON.stringify(normalize(saved));

  // Peringkat langsung (SKPL-F-08): agregat server dikurangi suara tersimpan Anda,
  // ditambah alokasi di layar. Hanya pratinjau; hasil resmi tetap dihitung server.
  const live = useMemo(
    () =>
      rankProposals(
        proposals.map((p) => {
          const before = saved[p.id] ?? 0;
          const mine = canVote ? (alloc[p.id] ?? 0) : before;
          const baseVotes = p.qvTotalVotes - before;
          const baseVoters = p.qvVoterCount - (before > 0 ? 1 : 0);
          return { ...p, qvTotalVotes: baseVotes + mine, qvVoterCount: baseVoters + (mine > 0 ? 1 : 0) };
        }),
      ),
    [proposals, alloc, saved, canVote],
  );
  const maxVotes = Math.max(1, ...live.map((p) => p.qvTotalVotes));

  const change = (id: string, delta: number) => {
    setAlloc((prev) => {
      const cur = prev[id] ?? 0;
      const next = Math.max(0, Math.min(MAX_VOTES_PER_PROPOSAL, cur + delta));
      if (creditsUsed({ ...prev, [id]: next }) > quota) return prev;
      return { ...prev, [id]: next };
    });
  };

  const chosen = proposals.filter((p) => (alloc[p.id] ?? 0) > 0);

  const save = async () => {
    const ok = await run("save", async () => {
      const allocations = chosen.map((p) => ({ proposalId: p.id, votes: alloc[p.id] ?? 0 }));
      await apiSend("POST", `/api/cycles/${id}/vote`, { allocations });
      await refresh();
      return true;
    });
    if (ok) setPanel("done");
  };

  return (
    <>
      <PageHeader
        kicker="Pemilihan usulan warga"
        title="Pilih usulan yang paling dibutuhkan desa"
      />

      <div className={cx("gutter grid grid-cols-1 gap-6 py-6 lg:grid-cols-12", canVote && "pb-36 lg:pb-6")}>
        <div className="flex flex-col gap-4 lg:col-span-8">
          {!open ? (
            <Notice tone={cycle.status === "DRAFT" ? "info" : "lock"} title={cycle.status === "DRAFT" ? "Pemungutan suara belum dibuka." : "Pemungutan suara sudah selesai dan hasilnya telah dikunci."}>
              {cycle.status === "DRAFT" ? "Pengurus desa akan membuka pemungutan suara setelah daftar usulan warga selesai dicatat." : (
                <>
                  Urutan akhir hasil pilihan warga dapat dilihat di halaman <Link className="font-semibold underline" href={`/c/${id}/v1`}>Hasil Suara Warga</Link>.
                </>
              )}
            </Notice>
          ) : (
            <RoleGate role={role} capability="vote" what="Memilih usulan" isSandbox={isSandbox} cycleId={id} />
          )}

          {canVote ? <HowToVote quota={quota} /> : null}

          <ul className="flex flex-col gap-3">
            {proposals.map((p) => {
              const v = (canVote ? alloc[p.id] : saved[p.id]) ?? 0;
              const totalVotes = p.qvTotalVotes - (saved[p.id] ?? 0) + v;
              const nextCost = 2 * v + 1;
              const blockPlus = !canVote || v >= MAX_VOTES_PER_PROPOSAL || nextCost > remaining;
              return (
                <li key={p.id}>
                  <Card className={cx("flex flex-col gap-4 p-5 transition sm:flex-row sm:items-center", v > 0 && "border-sky ring-4 ring-sky/10")}>
                    <div className="min-w-0 flex-1">
                      <p className="text-lg leading-snug font-bold">{p.title}</p>
                      <p className="mt-1 text-base text-muted">
                        {p.locationTag} · perkiraan biaya {formatRupiahShort(p.estBudget)}
                      </p>
                      <p className="mt-0.5 text-sm text-muted">
                        {CATEGORY_LABELS[p.category]} · <span className="num">{totalVotes}</span> suara dari semua warga
                      </p>
                    </div>
                    {canVote && v === 0 ? (
                      <Button
                        variant="outline"
                        disabled={blockPlus}
                        aria-label={`Pilih usulan ${p.title}`}
                        onClick={() => change(p.id, 1)}
                        className="w-full border-sky text-sky-700 sm:w-auto"
                      >
                        <Plus className="size-5" /> {blockPlus ? "Poin sudah habis" : "Pilih usulan ini"}
                      </Button>
                    ) : canVote ? (
                      <div className="flex flex-col gap-2 sm:items-center">
                        <div className="flex items-center justify-between gap-3 sm:justify-center">
                          <button
                            type="button"
                            aria-label={`Kurangi suara untuk ${p.title}`}
                            onClick={() => change(p.id, -1)}
                            className="flex size-12 items-center justify-center rounded-full border-2 border-line-strong bg-white transition hover:border-ink"
                          >
                            <Minus className="size-5" strokeWidth={2.5} />
                          </button>
                          <span className="min-w-20 text-center leading-tight" aria-live="polite">
                            <span className="num block text-2xl font-bold">{v}</span>
                            <span className="block text-sm text-muted">suara</span>
                          </span>
                          <button
                            type="button"
                            aria-label={`Tambah suara untuk ${p.title}`}
                            disabled={blockPlus}
                            onClick={() => change(p.id, 1)}
                            className="flex size-12 items-center justify-center rounded-full bg-ink text-white transition hover:bg-sky-700 disabled:bg-line-strong"
                          >
                            <Plus className="size-5" strokeWidth={2.5} />
                          </button>
                        </div>
                        <p className="num text-center text-sm text-muted">
                          Memakai <b className="text-ink">{v * v} poin</b>
                          <span className="block">
                            {v >= MAX_VOTES_PER_PROPOSAL ? "Sudah paling banyak" : nextCost > remaining ? `Sisa poin tidak cukup (perlu ${nextCost})` : `Tambah 1 suara: ${nextCost} poin`}
                          </span>
                        </p>
                      </div>
                    ) : v > 0 ? (
                      <span className="num inline-flex items-center gap-2 text-base font-bold text-sky-700">
                        <Check className="size-5" strokeWidth={3} /> Anda memberi {v} suara
                      </span>
                    ) : null}
                  </Card>
                </li>
              );
            })}
          </ul>
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-[150px] lg:col-span-4 lg:self-start">
          <Card className="border-0 bg-ink p-6 text-white">
            <div className="flex items-end justify-between">
              <div>
                <p className="text-xs font-semibold tracking-[0.16em] text-white/60 uppercase">Sisa poin suara</p>
                <p className={cx("num text-6xl font-bold tracking-tight", remaining === 0 && "text-scarlet")}>{canVote ? remaining : quota - creditsUsed(saved)}</p>
              </div>
              <p className="num pb-2 text-sm text-white/75">terpakai {canVote ? used : creditsUsed(saved)}/{quota} poin</p>
            </div>
            <div className="mt-5 hidden grid-cols-20 gap-1 lg:grid" aria-hidden>
              {Array.from({ length: quota }, (_, i) => (
                <span key={i} className={cx("aspect-square rounded-[4px] transition-colors", i < (canVote ? used : creditsUsed(saved)) ? "bg-sky" : "bg-white/10")} />
              ))}
            </div>
            {canVote ? (
              <div className="mt-5 hidden flex-col gap-2 lg:flex">
                <Button variant="primary" size="lg" disabled={!dirty || !!busy} onClick={() => setPanel("check")} className="w-full">
                  {ballot?.receiptHash ? "Simpan perubahan" : "Simpan pilihan saya"}
                </Button>
                {dirty ? (
                  <button type="button" onClick={() => setAlloc(saved)} className="inline-flex min-h-11 items-center justify-center gap-2 text-sm font-semibold text-white/80 hover:text-white">
                    <RotateCcw className="size-3.5" /> Kembalikan ke pilihan sebelumnya
                  </button>
                ) : null}
              </div>
            ) : null}
          </Card>

          {ballot?.receiptHash ? (
            <Card className="p-5">
              <p className="flex items-center gap-2 text-sm font-bold">
                <Receipt className="size-4 text-sky" /> Bukti pilihan Anda
              </p>
              <p className="mt-1 text-sm text-muted">Disimpan pada {formatDateTime(ballot.submittedAt)}. Setelah pemilihan ditutup, buka halaman Hasil Suara lalu tekan “Cek suara saya” untuk memastikan suara Anda dihitung.</p>
              <HashBadge hash={ballot.receiptHash} className="mt-3" />
            </Card>
          ) : null}

          <Card className="p-5">
            <div className="flex items-center justify-between">
              <p className="flex items-center gap-2 text-sm font-bold">
                <Trophy className="size-4 text-sky" /> Urutan suara saat ini
              </p>
              {dirty && canVote ? <span className="rounded-full bg-warn-50 px-2 py-0.5 text-xs font-semibold text-warn">belum disimpan</span> : <span className="flex items-center gap-1 text-xs font-semibold text-ok"><BadgeCheck className="size-3.5" /> tersimpan</span>}
            </div>
            <ol className="mt-4 flex flex-col gap-3">
              {live.map((p) => (
                <li key={p.id} className="grid grid-cols-[1.75rem_1fr_2.5rem] items-center gap-2 text-sm">
                  <span className="num text-xs font-bold text-muted">#{p.rankOrder}</span>
                  <div className="min-w-0">
                    <p className="truncate font-medium">{p.title}</p>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-cloud">
                      <div className="h-full rounded-full bg-sky transition-all duration-500" style={{ width: `${(p.qvTotalVotes / maxVotes) * 100}%` }} />
                    </div>
                  </div>
                  <span className="num text-right font-semibold">{p.qvTotalVotes}</span>
                </li>
              ))}
            </ol>
            <p className="mt-4 text-xs text-muted">Jika jumlah suara sama, usulan yang dipilih lebih banyak keluarga dan biayanya lebih hemat ditempatkan lebih atas.</p>
          </Card>
        </aside>
      </div>

      {/* HP: sisa poin & tombol simpan selalu terlihat tanpa harus menggulir ke bawah */}
      {canVote ? (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 shadow-lift backdrop-blur-xl lg:hidden print:hidden">
          <div className="gutter flex items-center justify-between gap-4 py-3">
            <p className="leading-tight" aria-live="polite">
              <span className="block text-sm text-muted">Sisa poin</span>
              <span className={cx("num text-2xl font-bold", remaining === 0 && "text-scarlet-700")}>{remaining}</span>
              <span className="num text-sm text-muted"> dari {quota}</span>
            </p>
            <Button variant="primary" size="lg" disabled={!dirty || !!busy} onClick={() => setPanel("check")} className="flex-1 sm:flex-none">
              {!dirty && ballot?.receiptHash ? "Sudah tersimpan" : "Simpan pilihan"}
            </Button>
          </div>
        </div>
      ) : null}

      <Drawer open={panel !== null} onClose={closePanel} title={panel === "done" ? "Pilihan tersimpan" : "Periksa pilihan Anda"}>
        {panel === "done" ? (
          <div className="flex flex-col gap-5 p-6">
            <CheckCircle2 className="size-16 text-ok" />
            <div>
              <p className="text-2xl font-bold">Terima kasih, pilihan keluarga Anda sudah tersimpan.</p>
              <p className="mt-2 text-base text-muted">Anda tidak perlu melakukan apa-apa lagi. Kalau berubah pikiran, pilihan masih bisa diubah selama pemilihan belum ditutup.</p>
            </div>
            {ballot?.receiptHash ? (
              <div className="rounded-2xl border border-line bg-white p-4">
                <p className="text-base font-bold">Bukti pilihan Anda</p>
                <p className="mt-1 mb-3 text-sm text-muted">Tidak perlu dicatat. Setelah pemilihan ditutup, masuk lagi dengan kartu yang sama lalu tekan “Cek suara saya” di halaman Hasil Suara.</p>
                <HashBadge hash={ballot.receiptHash} />
              </div>
            ) : null}
            <ButtonLink href={`/c/${id}`} variant="dark" size="lg">
              Selesai
            </ButtonLink>
            <Button variant="outline" size="lg" onClick={closePanel}>
              Kembali ke daftar usulan
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-5 p-6">
            {chosen.length > 0 ? (
              <>
                <p className="text-base text-muted">Anda memilih {chosen.length} usulan. Apakah sudah benar?</p>
                <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
                  {chosen.map((p) => (
                    <li key={p.id} className="flex items-center justify-between gap-4 p-4">
                      <span className="text-base font-semibold">{p.title}</span>
                      <span className="num shrink-0 text-base font-bold text-sky-700">{alloc[p.id]} suara</span>
                    </li>
                  ))}
                </ul>
                {remaining > 0 ? <p className="text-base text-muted">Masih ada sisa {remaining} poin. Tidak harus dihabiskan.</p> : null}
              </>
            ) : (
              <p className="text-base">Anda belum memilih usulan apa pun. Kalau disimpan, pilihan sebelumnya akan dikosongkan.</p>
            )}
            <Button variant="primary" size="lg" disabled={!!busy} onClick={() => void save()}>
              {busy ? <Loader2 className="size-5 animate-spin" /> : null} Ya, simpan pilihan <ArrowRight className="size-5" />
            </Button>
            <Button variant="outline" size="lg" disabled={!!busy} onClick={closePanel}>
              Belum, saya mau ubah lagi
            </Button>
          </div>
        )}
      </Drawer>
    </>
  );
}

/** Petunjuk singkat tiga langkah; rincian hitungan poin disembunyikan agar tidak membingungkan. */
function HowToVote({ quota }: { quota: number }) {
  return (
    <Card className="p-5 md:p-6">
      <h2 className="text-lg font-bold">Caranya mudah</h2>
      <ol className="mt-3 grid gap-3 md:grid-cols-3">
        {["Baca daftar usulan di bawah.", "Tekan “Pilih usulan ini”. Tekan + kalau ingin mendukung lebih kuat.", "Tekan tombol merah “Simpan pilihan”."].map((t, i) => (
          <li key={t} className="flex items-start gap-3 text-base">
            <span className="num flex size-8 shrink-0 items-center justify-center rounded-full bg-sky-700 font-bold text-white">{i + 1}</span>
            <span className="pt-0.5">{t}</span>
          </li>
        ))}
      </ol>
      <details className="mt-4 border-t border-line pt-3">
        <summary className="min-h-11 cursor-pointer content-center text-base font-semibold text-sky-700">Bagaimana poin dihitung?</summary>
        <p className="mt-1 text-base text-muted">
          Setiap keluarga punya {quota} poin. Memberi 1 suara memakai 1 poin, 2 suara memakai 4 poin, dan 3 suara memakai 9 poin. Makin banyak suara untuk satu usulan, makin besar poinnya, supaya pilihan terbagi adil.
        </p>
      </details>
    </Card>
  );
}

function creditsUsed(allocations: Record<string, number>): number {
  return Object.values(allocations).reduce((sum, v) => sum + v * v, 0);
}

function normalize(a: Record<string, number>) {
  return Object.fromEntries(Object.entries(a).filter(([, v]) => v > 0).sort(([x], [y]) => x.localeCompare(y)));
}
