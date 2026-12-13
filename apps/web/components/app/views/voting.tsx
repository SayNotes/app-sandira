"use client";

import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { ArrowRight, Check, CheckCircle2, Loader2 } from "lucide-react";
import { CATEGORY_LABELS } from "@sandira/shared/enums";
import { MAX_VOTES_PER_PROPOSAL } from "@sandira/shared/constants";
import { rankProposals } from "@sandira/engine/qv";
import { apiSend } from "@/lib/api/client";
import { useBallot, useProposals } from "@/lib/api/hooks";
import { formatDateTime, formatRupiahShort } from "@/lib/format";
import { cx } from "@/components/ui";
import { DualDotMark } from "@/components/landing/qv-playground";
import { useCycleCtx } from "../cycle-shell";
import { Drawer, HashBadge, Notice, PageHeader, RoleGate, useAction } from "../kit";

const CURVE_STEPS = [1, 2, 3, 4, 5, 6] as const;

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

  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);

  // null = tertutup; "check" = periksa ulang sebelum simpan; "done" = berhasil tersimpan.
  const [panel, setPanel] = useState<null | "check" | "done">(null);
  const closePanel = useCallback(() => setPanel(null), []);

  const open = cycle.status === "VOTING";
  const canVote = open && can("vote") && !ballotQ.isPending;
  const quota = cycle.creditQuota;
  const activeAlloc = canVote ? alloc : saved;
  const used = creditsUsed(activeAlloc);
  const remaining = quota - used;
  const dirty = JSON.stringify(normalize(alloc)) !== JSON.stringify(normalize(saved));

  const previewExtra = useMemo(() => {
    if (!canVote || !hoveredId) return 0;
    const cur = alloc[hoveredId] ?? 0;
    const cost = 2 * cur + 1;
    return cur < MAX_VOTES_PER_PROPOSAL && cost <= remaining ? cost : 0;
  }, [canVote, hoveredId, alloc, remaining]);

  const hoveredProposal = hoveredId ? proposals.find((p) => p.id === hoveredId) ?? null : null;
  const highlightedVotes = activeAlloc[hoveredId ?? activeId ?? ""] ?? 0;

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

  const setDirect = (proposalId: string, nextVal: number) => {
    setActiveId(proposalId);
    setAlloc((prev) => {
      const next = Math.max(0, Math.min(MAX_VOTES_PER_PROPOSAL, nextVal));
      if (creditsUsed({ ...prev, [proposalId]: next }) > quota) return prev;
      return { ...prev, [proposalId]: next };
    });
  };

  const change = (proposalId: string, delta: number) => {
    setDirect(proposalId, (alloc[proposalId] ?? 0) + delta);
  };

  const chosen = proposals.filter((p) => (activeAlloc[p.id] ?? 0) > 0);

  const save = async () => {
    const ok = await run("save", async () => {
      const allocations = proposals
        .filter((p) => (alloc[p.id] ?? 0) > 0)
        .map((p) => ({ proposalId: p.id, votes: alloc[p.id] ?? 0 }));
      await apiSend("POST", `/api/cycles/${id}/vote`, { allocations });
      await refresh();
      return true;
    });
    if (ok) setPanel("done");
  };

  // Pastikan matriks mendukung kuota standar 100 (10x10) maupun kuota kustom
  const matrixTotal = quota > 0 ? quota : 100;
  const matrixRows = Math.ceil(matrixTotal / 10);

  return (
    <>
      <PageHeader
        kicker="Pemilihan usulan warga"
        title="Pilih usulan yang paling dibutuhkan desa"
      />

      <div className={cx("gutter py-6", canVote && "pb-36 lg:pb-8")}>
        {!open ? (
          <Notice
            tone={cycle.status === "DRAFT" ? "info" : "lock"}
            title={cycle.status === "DRAFT" ? "Pemungutan suara belum dibuka." : "Pemungutan suara sudah selesai dan hasilnya telah dikunci."}
            className="mb-4"
          >
            {cycle.status === "DRAFT" ? (
              "Pengurus desa akan membuka pemungutan suara setelah daftar usulan warga selesai dicatat."
            ) : (
              <>
                Urutan akhir hasil pilihan warga dapat dilihat di halaman{" "}
                <Link className="font-semibold underline" href={`/c/${id}/v1`}>
                  Hasil Suara Warga
                </Link>
                .
              </>
            )}
          </Notice>
        ) : (
          <div className="mb-4 empty:mb-0">
            <RoleGate role={role} capability="vote" what="Memilih usulan" isSandbox={isSandbox} cycleId={id} />
          </div>
        )}

        {/* Kanvas Swiss Dot-Matrix Modular */}
        <div className="bg-frame p-3 sm:p-4">
          <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12">
            {/* Kolom Kiri: Petunjuk + Modul Putih Daftar Usulan */}
            <div className="flex flex-col gap-3.5 lg:col-span-7">
              {canVote ? (
                <div className="bg-charcoal p-5 text-white sm:p-6">
                  <div className="flex items-center justify-between gap-4">
                    <h2 className="text-xl font-normal tracking-[-0.025em] sm:text-2xl">Tiga langkah memilih usulan.</h2>
                    <DualDotMark className="text-white/80" />
                  </div>
                  <ol className="mt-4 grid gap-3 border-t border-white/15 pt-4 font-mono text-xs leading-relaxed text-white/80 sm:grid-cols-3">
                    <li>
                      <span className="block text-white">01 / Baca usulan</span>
                      Lihat kegiatan, lokasi, dan perkiraan biayanya di bawah.
                    </li>
                    <li>
                      <span className="block text-white">02 / Bagi {quota} poin</span>
                      Tekan tombol [+] atau titik bulat untuk memberi suara.
                    </li>
                    <li>
                      <span className="block text-white">03 / Simpan pilihan</span>
                      Tekan tombol Simpan Pilihan di panel biru kanan.
                    </li>
                  </ol>
                </div>
              ) : null}

              <div className="bg-white p-5 text-charcoal sm:p-8">
                <div className="flex flex-wrap items-start justify-between gap-4 pb-6">
                  <div className="space-y-3">
                    <DualDotMark className="text-charcoal" />
                    <h2 className="text-2xl leading-[1.03] font-normal tracking-[-0.03em] text-charcoal sm:text-3xl">
                      Daftar usulan
                      <br />
                      musyawarah warga.
                    </h2>
                  </div>
                  <div className="text-right font-mono">
                    <span className="num block text-xs text-cobalt">
                      {cycle.year} · {proposals.length} usulan
                    </span>
                    <span className="num mt-0.5 block text-2xl font-normal tracking-tight text-charcoal">
                      {remaining} tersisa
                    </span>
                  </div>
                </div>

                <ul className="divide-y divide-frame border-y border-frame">
                  {proposals.map((p, rowIdx) => {
                    const v = activeAlloc[p.id] ?? 0;
                    const pts = v * v;
                    const totalVotes = p.qvTotalVotes - (saved[p.id] ?? 0) + v;
                    const nextCost = 2 * v + 1;
                    const canAdd = canVote && v < MAX_VOTES_PER_PROPOSAL && nextCost <= remaining;
                    const maxAffordable = remaining + pts;

                    return (
                      <li key={p.id} className="flex flex-col justify-between gap-4 py-5 sm:flex-row sm:items-center">
                        <div className="min-w-0 flex-1 space-y-2">
                          <div className="flex items-baseline gap-2.5">
                            <span className="num font-mono text-xs text-cobalt">{String(rowIdx + 1).padStart(2, "0")}</span>
                            <h3 className="text-lg leading-snug font-medium tracking-[-0.015em] text-charcoal">{p.title}</h3>
                          </div>
                          <p className="font-mono text-xs leading-relaxed text-muted">
                            {p.locationTag} · {CATEGORY_LABELS[p.category]} · {formatRupiahShort(p.estBudget)} ·{" "}
                            <span className="num text-charcoal">{totalVotes} suara warga</span>
                          </p>

                          {canVote ? (
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-0.5">
                              <div className="flex items-center gap-1" role="group" aria-label={`Titik suara ${p.title}`}>
                                {Array.from({ length: MAX_VOTES_PER_PROPOSAL }, (_, idx) => {
                                  const target = idx + 1;
                                  const cost = target * target;
                                  const filled = target <= v;
                                  const isNext = target === v + 1 && canAdd;
                                  const affordable = cost <= maxAffordable;
                                  return (
                                    <button
                                      key={target}
                                      type="button"
                                      disabled={!affordable && !filled}
                                      aria-label={`${target} suara (${cost} poin) untuk ${p.title}`}
                                      title={target === v ? `Kurangi ke ${target - 1} suara` : `${target} suara (${cost} poin)`}
                                      onClick={() => setDirect(p.id, target === v ? target - 1 : target)}
                                      className="flex size-5 items-center justify-center disabled:cursor-not-allowed"
                                    >
                                      <span
                                        className={cx(
                                          "block rounded-full transition-all",
                                          filled
                                            ? "size-2.5 bg-cobalt"
                                            : isNext
                                              ? "size-2.5 border-[1.5px] border-cobalt"
                                              : affordable
                                                ? "size-1.5 bg-charcoal/35 hover:size-2 hover:bg-cobalt"
                                                : "size-1 bg-charcoal/15",
                                        )}
                                      />
                                    </button>
                                  );
                                })}
                              </div>
                              <span className="num font-mono text-xs text-muted">
                                {pts} poin{" "}
                                {canAdd
                                  ? `/ +${nextCost} berikutnya`
                                  : v >= MAX_VOTES_PER_PROPOSAL
                                    ? "/ batas maks"
                                    : "/ sisa tak cukup"}
                              </span>
                            </div>
                          ) : null}
                        </div>

                        {canVote ? (
                          <div className="flex shrink-0 items-center self-end border border-charcoal/20 sm:self-center">
                            <button
                              type="button"
                              aria-label={`Kurangi suara untuk ${p.title}`}
                              disabled={v === 0}
                              onClick={() => change(p.id, -1)}
                              className="flex size-11 items-center justify-center font-mono text-lg text-charcoal transition hover:bg-cloud disabled:opacity-25"
                            >
                              −
                            </button>
                            <span
                              className="num flex size-11 items-center justify-center border-x border-charcoal/20 bg-cloud/60 font-mono text-lg font-semibold text-charcoal"
                              aria-live="polite"
                            >
                              {v}
                            </span>
                            <button
                              type="button"
                              aria-label={`Tambah suara untuk ${p.title}`}
                              disabled={!canAdd}
                              onMouseEnter={() => setHoveredId(p.id)}
                              onMouseLeave={() => setHoveredId(null)}
                              onFocus={() => setHoveredId(p.id)}
                              onBlur={() => setHoveredId(null)}
                              onClick={() => change(p.id, 1)}
                              className="flex size-11 items-center justify-center bg-charcoal font-mono text-lg text-white transition hover:bg-cobalt disabled:bg-frame disabled:text-muted"
                            >
                              +
                            </button>
                          </div>
                        ) : v > 0 ? (
                          <span className="num inline-flex items-center gap-2 self-start border border-cobalt/30 bg-cobalt-50 px-3 py-1.5 font-mono text-xs font-semibold text-cobalt sm:self-center">
                            <Check className="size-3.5" strokeWidth={2.5} /> {v} suara ({pts} poin)
                          </span>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>

                {canVote ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-4 font-mono text-xs text-muted">
                    <span>Sorot tombol [+] untuk melihat tambahan titik ○ di matriks kanan</span>
                    {used > 0 ? (
                      <button
                        type="button"
                        onClick={() => {
                          setHoveredId(null);
                          setAlloc({});
                        }}
                        className="underline hover:text-charcoal"
                      >
                        Kosongkan pilihan
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </div>

            {/* Kolom Kanan Sticky: Modul Cobalt 10×10 + Skala Poin + Bukti + Peringkat */}
            <aside className="flex flex-col gap-3.5 lg:sticky lg:top-[146px] lg:col-span-5 lg:self-start">
              {/* Modul Cobalt Elektrik: Matriks 10×10 & Tombol Simpan */}
              <div className="flex flex-col justify-between gap-6 bg-cobalt p-6 text-white sm:p-7">
                <div className="flex items-start justify-between gap-4">
                  <p className="max-w-xs font-mono text-xs leading-relaxed text-white/90" aria-live="polite">
                    {hoveredProposal && previewExtra > 0
                      ? `Sorot +1 suara (${hoveredProposal.title}): cincin ○ menunjukkan +${previewExtra} poin yang dibutuhkan.`
                      : `${used} titik padat (●) terpakai dari ${quota} jatah poin keluarga. Tersisa ${remaining} titik bebas (·).`}
                  </p>
                  <span className="num shrink-0 font-mono text-xl font-semibold">
                    {used}/{quota}
                  </span>
                </div>

                <div
                  className="grid grid-cols-10 gap-1.5 py-1"
                  role="img"
                  aria-label={`${used} dari ${quota} poin suara terpakai, tersisa ${remaining} poin`}
                >
                  {Array.from({ length: matrixRows * 10 }, (_, idx) => {
                    const row = Math.floor(idx / 10);
                    const col = idx % 10;
                    const seqFromBottom = (matrixRows - 1 - row) * 10 + col;
                    if (seqFromBottom >= matrixTotal) {
                      return <span key={idx} className="aspect-square" />;
                    }
                    const isFilled = seqFromBottom < used;
                    const isRing = !isFilled && seqFromBottom < used + previewExtra;
                    return (
                      <span key={idx} className="flex aspect-square items-center justify-center">
                        {isFilled ? (
                          <span className="block size-2.5 rounded-full bg-white transition-transform duration-200 sm:size-3" />
                        ) : isRing ? (
                          <span className="block size-2.5 rounded-full border-2 border-white sm:size-3" />
                        ) : (
                          <span className="block size-1 rounded-full bg-white/40" />
                        )}
                      </span>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/20 pt-3 font-mono text-xs text-white/85">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="inline-block size-2.5 rounded-full bg-white" /> Terpakai
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="inline-block size-2.5 rounded-full border-2 border-white" /> +1 Suara
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="inline-block size-1.5 rounded-full bg-white/45" /> Tersisa
                  </span>
                </div>

                {canVote ? (
                  <div className="hidden flex-col gap-2.5 border-t border-white/20 pt-4 lg:flex">
                    <button
                      type="button"
                      disabled={!dirty || !!busy}
                      onClick={() => setPanel("check")}
                      className="flex h-12 w-full items-center justify-center gap-2 bg-white px-5 text-sm font-semibold text-cobalt transition hover:bg-cloud disabled:bg-white/20 disabled:text-white/55"
                    >
                      {ballot?.receiptHash ? "Simpan perubahan pilihan" : "Simpan pilihan saya"}
                      <ArrowRight className="size-4" />
                    </button>
                    {dirty ? (
                      <button
                        type="button"
                        onClick={() => setAlloc(saved)}
                        className="py-1 font-mono text-xs text-white/80 underline hover:text-white"
                      >
                        Kembalikan ke pilihan sebelumnya
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </div>

              {/* Modul Putih: Skala Titik Kuadratik */}
              <div className="flex flex-col justify-between gap-4 bg-white p-5 text-charcoal sm:flex-row sm:items-end sm:p-6">
                <div className="space-y-1">
                  <span className="block font-mono text-xs text-cobalt">Skala poin</span>
                  <p className="text-xl leading-[1.06] font-normal tracking-[-0.03em] text-charcoal">
                    Makin kuat,
                    <br />
                    makin menanjak.
                  </p>
                  <p className="font-mono text-xs text-muted">s = suara, p = poin</p>
                </div>
                <div className="grid grid-cols-6 gap-2.5" aria-label="Tangga biaya poin 1 sampai 6 suara">
                  {CURVE_STEPS.map((s) => {
                    const p = s * s;
                    const current = highlightedVotes === s;
                    return (
                      <div key={s} className="flex flex-col items-center gap-1.5">
                        <div className="flex h-12 w-5 flex-col items-center justify-end">
                          <span
                            style={{ marginBottom: `${Math.round((p / 36) * 34)}px` }}
                            className={cx(
                              "block rounded-full transition-all",
                              current ? "size-3 border-2 border-cobalt bg-white" : "size-2 bg-cobalt",
                            )}
                          />
                        </div>
                        <span className={cx("num font-mono text-xs font-semibold", current ? "text-cobalt" : "text-charcoal")}>
                          {p}p
                        </span>
                        <span className="num font-mono text-xs text-muted">{s}s</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Modul Arang Matte: Bukti Pilihan Keluarga */}
              {ballot?.receiptHash ? (
                <div className="space-y-3 bg-charcoal p-5 text-white sm:p-6">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-base font-normal tracking-[-0.02em]">Bukti pilihan keluarga Anda.</p>
                    <DualDotMark className="text-white/80" />
                  </div>
                  <p className="font-mono text-xs leading-relaxed text-white/70">
                    Tersimpan pada {formatDateTime(ballot.submittedAt)}. Cek keaslian suara keluarga Anda kapan saja di halaman Hasil Suara.
                  </p>
                  <HashBadge hash={ballot.receiptHash} tone="dark" />
                </div>
              ) : null}

              {/* Modul Putih: Urutan Suara Desa Saat Ini */}
              <div className="bg-white p-5 text-charcoal sm:p-6">
                <div className="flex items-baseline justify-between gap-3 border-b border-frame pb-3">
                  <div>
                    <span className="block font-mono text-xs text-cobalt">Peringkat desa</span>
                    <h3 className="mt-0.5 text-xl font-normal tracking-[-0.025em]">Urutan suara saat ini.</h3>
                  </div>
                  <span className="font-mono text-xs text-muted">{dirty && canVote ? "pratinjau" : "tersimpan"}</span>
                </div>
                <ol className="mt-4 flex flex-col gap-3">
                  {live.map((p) => (
                    <li key={p.id} className="grid grid-cols-[2rem_1fr_2.5rem] items-center gap-2 text-sm">
                      <span className="num font-mono text-xs text-cobalt">#{p.rankOrder}</span>
                      <div className="min-w-0">
                        <p className="truncate font-medium text-charcoal">{p.title}</p>
                        <div className="mt-1 h-1.5 overflow-hidden bg-frame">
                          <div
                            className="h-full bg-cobalt transition-all duration-500"
                            style={{ width: `${(p.qvTotalVotes / maxVotes) * 100}%` }}
                          />
                        </div>
                      </div>
                      <span className="num text-right font-mono text-xs font-semibold text-charcoal">{p.qvTotalVotes}</span>
                    </li>
                  ))}
                </ol>
                <p className="mt-4 border-t border-frame pt-3 font-mono text-xs leading-relaxed text-muted">
                  Jika jumlah suara sama, usulan yang dipilih lebih banyak keluarga dan biayanya lebih hemat ditempatkan lebih atas.
                </p>
              </div>
            </aside>
          </div>
        </div>
      </div>

      {/* Bilah Bawah HP: Tajam & Kontras Tinggi */}
      {canVote ? (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-charcoal/15 bg-white lg:hidden print:hidden">
          <div className="gutter flex items-center justify-between gap-4 py-3">
            <p className="font-mono leading-tight" aria-live="polite">
              <span className="block text-xs text-muted">Tersisa</span>
              <span className={cx("num text-2xl font-semibold", remaining === 0 ? "text-scarlet-700" : "text-cobalt")}>
                {remaining}
              </span>
              <span className="num text-xs text-muted">/{quota}</span>
            </p>
            <button
              type="button"
              disabled={!dirty || !!busy}
              onClick={() => setPanel("check")}
              className="flex h-12 flex-1 items-center justify-center gap-2 bg-cobalt px-6 text-sm font-semibold text-white transition hover:bg-cobalt-700 disabled:bg-frame disabled:text-muted sm:flex-none"
            >
              {!dirty && ballot?.receiptHash ? "Sudah tersimpan" : "Simpan pilihan"}
            </button>
          </div>
        </div>
      ) : null}

      <Drawer open={panel !== null} onClose={closePanel} title={panel === "done" ? "Pilihan tersimpan" : "Periksa pilihan Anda"}>
        {panel === "done" ? (
          <div className="flex flex-col gap-5 p-6">
            <CheckCircle2 className="size-14 text-cobalt" />
            <div>
              <p className="text-2xl font-normal tracking-[-0.03em] text-charcoal">
                Terima kasih, pilihan keluarga Anda sudah tersimpan.
              </p>
              <p className="mt-2 text-base text-muted">
                Anda tidak perlu melakukan apa-apa lagi. Kalau berubah pikiran, pilihan masih bisa diubah selama pemilihan belum ditutup.
              </p>
            </div>
            {ballot?.receiptHash ? (
              <div className="border border-frame bg-white p-4">
                <p className="text-base font-semibold text-charcoal">Bukti pilihan keluarga Anda</p>
                <p className="mt-1 mb-3 text-sm text-muted">
                  Tidak perlu dicatat manual. Setelah pemilihan ditutup, masuk lagi dengan kartu yang sama lalu cek di halaman Hasil Suara.
                </p>
                <HashBadge hash={ballot.receiptHash} />
              </div>
            ) : null}
            <Link
              href={`/c/${id}`}
              className="flex h-12 items-center justify-center bg-charcoal px-6 text-sm font-semibold text-white transition hover:bg-cobalt"
            >
              Selesai & kembali ke ringkasan
            </Link>
            <button
              type="button"
              onClick={closePanel}
              className="flex h-12 items-center justify-center border border-charcoal/25 bg-white px-6 text-sm font-semibold text-charcoal transition hover:bg-cloud"
            >
              Kembali ke daftar usulan
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-5 p-6">
            {chosen.length > 0 ? (
              <>
                <p className="text-base text-muted">Anda memilih {chosen.length} usulan kegiatan. Apakah sudah sesuai?</p>
                <ul className="divide-y divide-frame border border-frame bg-white">
                  {chosen.map((p) => {
                    const v = alloc[p.id] ?? 0;
                    return (
                      <li key={p.id} className="flex items-center justify-between gap-4 p-4">
                        <span className="text-base font-medium text-charcoal">{p.title}</span>
                        <span className="num shrink-0 text-right font-mono">
                          <span className="block text-sm font-semibold text-cobalt">{v} suara</span>
                          <span className="block text-xs text-muted">{v * v} poin</span>
                        </span>
                      </li>
                    );
                  })}
                </ul>
                {remaining > 0 ? (
                  <p className="font-mono text-xs text-muted">Masih ada sisa {remaining} poin. Sisa poin tidak wajib dihabiskan.</p>
                ) : null}
              </>
            ) : (
              <p className="text-base text-charcoal">Anda belum memilih usulan apa pun. Kalau disimpan, pilihan sebelumnya akan dikosongkan.</p>
            )}
            <button
              type="button"
              disabled={!!busy}
              onClick={() => void save()}
              className="flex h-12 items-center justify-center gap-2 bg-cobalt px-6 text-sm font-semibold text-white transition hover:bg-cobalt-700 disabled:opacity-50"
            >
              {busy ? <Loader2 className="size-4 animate-spin" /> : null} Ya, simpan pilihan <ArrowRight className="size-4" />
            </button>
            <button
              type="button"
              disabled={!!busy}
              onClick={closePanel}
              className="flex h-12 items-center justify-center border border-charcoal/25 bg-white px-6 text-sm font-semibold text-charcoal transition hover:bg-cloud disabled:opacity-50"
            >
              Belum, saya mau ubah lagi
            </button>
          </div>
        )}
      </Drawer>
    </>
  );
}

function creditsUsed(allocations: Record<string, number>): number {
  return Object.values(allocations).reduce((sum, v) => sum + v * v, 0);
}

function normalize(a: Record<string, number>) {
  return Object.fromEntries(Object.entries(a).filter(([, v]) => v > 0).sort(([x], [y]) => x.localeCompare(y)));
}
