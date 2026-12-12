"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { BadgeCheck, Minus, Plus, Receipt, RotateCcw, Trophy } from "lucide-react";
import { CATEGORY_LABELS } from "@sandira/shared/enums";
import { MAX_VOTES_PER_PROPOSAL } from "@sandira/shared/constants";
import { rankProposals } from "@sandira/engine/qv";
import { apiSend } from "@/lib/api/client";
import { useBallot, useProposals } from "@/lib/api/hooks";
import { formatDateTime, formatRupiahShort } from "@/lib/format";
import { Button, Card, cx } from "@/components/ui";
import { useCycleCtx } from "../cycle-shell";
import { HashBadge, Notice, PageHeader, RoleGate, useAction } from "../kit";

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
  const rankOf = new Map(live.map((p) => [p.id, p.rankOrder]));
  const maxVotes = Math.max(1, ...live.map((p) => p.qvTotalVotes));

  const change = (id: string, delta: number) => {
    setAlloc((prev) => {
      const cur = prev[id] ?? 0;
      const next = Math.max(0, Math.min(MAX_VOTES_PER_PROPOSAL, cur + delta));
      if (creditsUsed({ ...prev, [id]: next }) > quota) return prev;
      return { ...prev, [id]: next };
    });
  };

  return (
    <>
      <PageHeader
        kicker="Pemungutan Suara Warga"
        title="Bagikan 100 poin suara ke usulan yang paling dibutuhkan"
      />

      <div className="gutter grid gap-6 py-6 lg:grid-cols-12">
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

          <ul className="flex flex-col gap-3">
            {proposals.map((p) => {
              const v = (canVote ? alloc[p.id] : saved[p.id]) ?? 0;
              const totalVotes = p.qvTotalVotes - (saved[p.id] ?? 0) + v;
              const nextCost = 2 * v + 1;
              const blockPlus = !canVote || v >= MAX_VOTES_PER_PROPOSAL || nextCost > remaining;
              return (
                <li key={p.id}>
                  <Card className={cx("flex flex-col gap-4 p-4 transition sm:flex-row sm:items-center md:p-5", v > 0 && "border-sky/40 ring-4 ring-sky/5")}>
                    <span className="num flex size-11 shrink-0 items-center justify-center rounded-xl bg-cloud text-sm font-bold text-muted">#{rankOf.get(p.id)}</span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[15px] font-semibold">{p.title}</p>
                      <p className="mt-0.5 text-xs text-muted">
                        {CATEGORY_LABELS[p.category]} · {p.locationTag} · {formatRupiahShort(p.estBudget)} · <span className="num">{totalVotes}</span> suara total
                      </p>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="num hidden text-right text-xs leading-tight text-muted md:block">
                        <span className="block font-semibold text-ink">{v * v} poin</span>
                        {canVote && v < MAX_VOTES_PER_PROPOSAL ? <span>tambah 1 = +{nextCost} poin</span> : null}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          aria-label={`Kurangi suara untuk ${p.title}`}
                          disabled={!canVote || v === 0}
                          onClick={() => change(p.id, -1)}
                          className="flex size-10 items-center justify-center rounded-full border border-line-strong transition hover:border-ink disabled:opacity-30"
                        >
                          <Minus className="size-4" />
                        </button>
                        <span className="num w-8 text-center text-xl font-bold" aria-live="polite">{v}</span>
                        <button
                          type="button"
                          aria-label={`Tambah suara untuk ${p.title}`}
                          disabled={blockPlus}
                          onClick={() => change(p.id, 1)}
                          title={canVote && nextCost > remaining ? `Perlu ${nextCost} poin lagi, sisa poin Anda ${remaining}` : undefined}
                          className="flex size-10 items-center justify-center rounded-full bg-ink text-white transition hover:bg-sky disabled:bg-line-strong"
                        >
                          <Plus className="size-4" />
                        </button>
                      </div>
                    </div>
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
              <p className="num pb-2 text-sm text-white/60">terpakai {canVote ? used : creditsUsed(saved)}/{quota} poin</p>
            </div>
            <div className="mt-5 grid grid-cols-10 gap-1" aria-hidden>
              {Array.from({ length: quota }, (_, i) => (
                <span key={i} className={cx("aspect-square rounded-[4px] transition-colors", i < (canVote ? used : creditsUsed(saved)) ? "bg-sky" : "bg-white/10")} />
              ))}
            </div>
            <p className="mt-3 text-xs leading-relaxed text-white/65">
              1 suara = 1 poin · 2 suara = 4 poin · 3 suara = 9 poin. Semakin banyak suara pada satu usulan, semakin besar poin yang terpakai.
            </p>
            {canVote ? (
              <div className="mt-5 flex flex-col gap-2">
                <Button
                  variant="primary"
                  size="lg"
                  disabled={!dirty || !!busy}
                  onClick={() =>
                    run(
                      "save",
                      async () => {
                        const allocations = proposals.map((p) => ({ proposalId: p.id, votes: alloc[p.id] ?? 0 })).filter((a) => a.votes > 0);
                        await apiSend("POST", `/api/cycles/${id}/vote`, { allocations });
                        await refresh();
                      },
                      "Pilihan suara Anda berhasil disimpan. Kode tanda terima telah dibuat.",
                    )
                  }
                  className="w-full"
                >
                  {ballot?.receiptHash ? "Simpan perubahan pilihan" : "Simpan pilihan suara"}
                </Button>
                {dirty ? (
                  <button type="button" onClick={() => setAlloc(saved)} className="inline-flex items-center justify-center gap-2 text-sm font-semibold text-white/70 hover:text-white">
                    <RotateCcw className="size-3.5" /> Kembalikan ke pilihan sebelumnya
                  </button>
                ) : null}
              </div>
            ) : null}
          </Card>

          {ballot?.receiptHash ? (
            <Card className="p-5">
              <p className="flex items-center gap-2 text-sm font-bold">
                <Receipt className="size-4 text-sky" /> Tanda terima suara Anda
              </p>
              <p className="mt-1 text-xs text-muted">Disimpan pada {formatDateTime(ballot.submittedAt)}. Simpan atau salin kode ini untuk mengecek bahwa suara keluarga Anda ikut dihitung di hasil akhir.</p>
              <HashBadge hash={ballot.receiptHash} className="mt-3" />
            </Card>
          ) : null}

          <Card className="p-5">
            <div className="flex items-center justify-between">
              <p className="flex items-center gap-2 text-sm font-bold">
                <Trophy className="size-4 text-sky" /> Urutan suara saat ini
              </p>
              {dirty && canVote ? <span className="rounded-full bg-warn-50 px-2 py-0.5 text-[11px] font-semibold text-warn">belum disimpan</span> : <span className="flex items-center gap-1 text-[11px] font-semibold text-ok"><BadgeCheck className="size-3.5" /> tersimpan</span>}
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
    </>
  );
}

function creditsUsed(allocations: Record<string, number>): number {
  return Object.values(allocations).reduce((sum, v) => sum + v * v, 0);
}

function normalize(a: Record<string, number>) {
  return Object.fromEntries(Object.entries(a).filter(([, v]) => v > 0).sort(([x], [y]) => x.localeCompare(y)));
}
