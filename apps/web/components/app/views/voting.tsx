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
import { useGuide } from "../guide";
import { ContentLoading, Drawer, HashBadge, Notice, PageHeader, RoleGate, useAction } from "../kit";
import { VotingGuide } from "./voting-guide";

const SCALE_STEPS = [1, 2, 3, 4, 5] as const;
/** Angka yang ditunjuk panduan latihan pada usulan pertama & kedua. */
const GUIDE_VOTES = [3, 2] as const;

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

  const [preview, setPreview] = useState<{ id: string; target: number } | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);

  // null = tertutup; "check" = periksa ulang sebelum simpan; "done" = berhasil tersimpan.
  const [panel, setPanel] = useState<null | "check" | "done">(null);
  const closePanel = useCallback(() => setPanel(null), []);

  const guide = useGuide();

  const open = cycle.status === "VOTING";
  const canVote = open && can("vote") && !ballotQ.isPending;
  const quota = cycle.creditQuota;
  const activeAlloc = canVote ? alloc : saved;
  const used = creditsUsed(activeAlloc);
  const remaining = quota - used;
  const dirty = JSON.stringify(normalize(alloc)) !== JSON.stringify(normalize(saved));

  const previewExtra = useMemo(() => {
    if (!canVote || !preview) return 0;
    const cur = alloc[preview.id] ?? 0;
    if (preview.target <= cur || preview.target > MAX_VOTES_PER_PROPOSAL) return 0;
    const extra = preview.target * preview.target - cur * cur;
    return extra <= remaining ? extra : 0;
  }, [canVote, preview, alloc, remaining]);

  const previewProposal = preview ? (proposals.find((p) => p.id === preview.id) ?? null) : null;
  const highlightedVotes = activeAlloc[preview?.id ?? activeId ?? ""] ?? 0;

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

  const matrixTotal = quota > 0 ? quota : 100;
  const matrixRows = Math.ceil(matrixTotal / 10);

  const header = <PageHeader kicker="Pemilihan usulan warga" title="Pilih usulan yang paling dibutuhkan desa" />;

  // Tanpa menunggu keduanya, panel poin (di HP letaknya di bawah daftar) sempat terlihat lalu terdorong jauh ke bawah.
  if (proposalsQ.isPending || (isWarga && ballotQ.isPending)) {
    return (
      <>
        {header}
        <ContentLoading />
      </>
    );
  }

  return (
    <>
      {header}

      <div
        className="gutter grid grid-cols-1 items-start gap-6 pt-6 pb-8 lg:grid-cols-[minmax(0,1fr)_23rem] xl:grid-cols-[minmax(0,1fr)_24.5rem]"
      >
        <div className="flex flex-col gap-5">
          {!open ? (
            <Notice
              tone={cycle.status === "DRAFT" ? "info" : "lock"}
              title={
                cycle.status === "DRAFT"
                  ? "Pemungutan suara belum dibuka."
                  : "Pemungutan suara sudah selesai dan hasilnya telah dikunci."
              }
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
            <RoleGate role={role} capability="vote" what="Memilih usulan" isSandbox={isSandbox} cycleId={id} />
          )}

          {canVote ? <HowToVote quota={quota} /> : null}

          {/* Kartu Daftar Usulan Musyawarah */}
          <div className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-white shadow-soft">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-cloud/80 px-5 py-4 sm:px-6">
              <div>
                <h2 className="text-lg font-bold tracking-tight text-ink sm:text-xl">Daftar usulan musyawarah warga</h2>
                <p className="mt-0.5 text-xs text-muted">
                  {canVote
                    ? "Ketuk kotak angka 1–10 atau tombol + / − pada usulan yang paling dibutuhkan."
                    : `${proposals.length} usulan warga tercatat pada tahun anggaran ${cycle.year}.`}
                </p>
              </div>
              {canVote && used > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setPreview(null);
                    setAlloc({});
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong bg-white px-3 py-1.5 text-xs font-semibold text-ink-soft transition hover:border-ink hover:text-ink"
                >
                  <RotateCcw className="size-3.5" /> Ulangi dari nol
                </button>
              ) : (
                <span className="num rounded-lg border border-line bg-white px-3 py-1.5 text-xs font-bold text-sky-700">
                  Sisa {remaining} poin
                </span>
              )}
            </div>

            <ul className="divide-y divide-line">
              {proposals.map((p, rowIdx) => {
                const v = activeAlloc[p.id] ?? 0;
                const pts = v * v;
                const totalVotes = p.qvTotalVotes - (saved[p.id] ?? 0) + v;
                const nextCost = 2 * v + 1;
                const canAdd = canVote && v < MAX_VOTES_PER_PROPOSAL && nextCost <= remaining;
                const maxAffordable = remaining + pts;

                return (
                  <li key={p.id} data-guide={rowIdx < 2 ? `usulan-${rowIdx + 1}` : undefined} className="px-5 py-4 sm:px-6">
                    {/* Baris atas: nomor kotak + judul & rincian + ringkasan poin + kontrol kotak */}
                    <div className="flex items-start justify-between gap-3 sm:items-center">
                      <div className="flex min-w-0 items-start gap-3">
                        <span className="num mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md bg-sky-50 text-xs font-bold text-sky-700 ring-1 ring-inset ring-sky-200">
                          {String(rowIdx + 1).padStart(2, "0")}
                        </span>
                        <div className="min-w-0">
                          <h3 className="text-base leading-snug font-bold text-ink sm:text-lg">{p.title}</h3>
                          <p className="mt-0.5 text-xs text-muted sm:text-sm">
                            {p.locationTag} · {CATEGORY_LABELS[p.category]} · perkiraan {formatRupiahShort(p.estBudget)} ·{" "}
                            <span className="num font-semibold text-ink-soft">{totalVotes} suara warga</span>
                          </p>
                        </div>
                      </div>

                      {canVote ? (
                        <div className="flex shrink-0 items-center gap-3">
                          <div className="num hidden text-right sm:block">
                            <span className="block text-sm leading-tight font-bold text-ink">{pts} poin</span>
                            <span className="block text-xs text-muted">{v} suara</span>
                          </div>

                          <div className="inline-flex items-center overflow-hidden rounded-lg border border-line-strong bg-white">
                            <button
                              type="button"
                              aria-label={`Kurangi suara untuk ${p.title}`}
                              disabled={v === 0}
                              onClick={() => change(p.id, -1)}
                              className="flex size-10 items-center justify-center text-ink transition hover:bg-cloud disabled:opacity-30 sm:size-11"
                            >
                              <Minus className="size-4" strokeWidth={2.5} />
                            </button>
                            <span
                              className="num flex h-10 w-10 items-center justify-center border-x border-line bg-cloud/60 text-base font-bold text-ink sm:h-11 sm:w-11 sm:text-lg"
                              aria-live="polite"
                            >
                              {v}
                            </span>
                            <button
                              type="button"
                              aria-label={`Tambah suara untuk ${p.title}`}
                              disabled={!canAdd}
                              onMouseEnter={() => setPreview({ id: p.id, target: v + 1 })}
                              onMouseLeave={() => setPreview(null)}
                              onFocus={() => setPreview({ id: p.id, target: v + 1 })}
                              onBlur={() => setPreview(null)}
                              onClick={() => change(p.id, 1)}
                              className="flex size-10 items-center justify-center bg-ink text-white transition hover:bg-sky-700 disabled:bg-line-strong sm:size-11"
                            >
                              <Plus className="size-4" strokeWidth={2.5} />
                            </button>
                          </div>
                        </div>
                      ) : v > 0 ? (
                        <span className="num inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-sky-50 px-3 py-1.5 text-sm font-bold text-sky-700 ring-1 ring-inset ring-sky-200">
                          <Check className="size-4" strokeWidth={3} /> {v} suara ({pts} poin)
                        </span>
                      ) : null}
                    </div>

                    {/* Baris bawah: 10 kotak angka suara seragam + keterangan biaya berikutnya */}
                    {canVote ? (
                      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                        <div
                          className="grid grid-cols-10 gap-1 sm:flex sm:items-center sm:gap-1"
                          role="group"
                          aria-label={`Kotak suara ${p.title}`}
                        >
                          {Array.from({ length: MAX_VOTES_PER_PROPOSAL }, (_, idx) => {
                            const target = idx + 1;
                            const cost = target * target;
                            const filled = target <= v;
                            const isPreviewed =
                              preview?.id === p.id && target > v && target <= preview.target && previewExtra > 0;
                            const isNext = target === v + 1 && canAdd;
                            const affordable = cost <= maxAffordable;

                            return (
                              <button
                                key={target}
                                type="button"
                                data-guide={rowIdx < 2 && target === GUIDE_VOTES[rowIdx] ? `usulan-${rowIdx + 1}-angka` : undefined}
                                disabled={!affordable && !filled}
                                aria-label={`${target} suara (${cost} poin) untuk ${p.title}`}
                                title={target === v ? `Kurangi ke ${target - 1} suara` : `${target} suara = ${cost} poin`}
                                onMouseEnter={() => (affordable && target > v ? setPreview({ id: p.id, target }) : null)}
                                onMouseLeave={() => setPreview(null)}
                                onClick={() => setDirect(p.id, target === v ? target - 1 : target)}
                                className={cx(
                                  "num flex h-8 w-full items-center justify-center rounded-[5px] border text-xs font-bold transition sm:w-8",
                                  filled
                                    ? "border-sky-700 bg-sky-700 text-white"
                                    : isPreviewed
                                      ? "border-sky-700 bg-sky-100 text-sky-800"
                                      : isNext
                                        ? "border-sky-700/60 bg-sky-50/70 text-sky-800 hover:border-sky-700 hover:bg-sky-100"
                                        : affordable
                                          ? "border-line-strong bg-white text-ink-soft hover:border-sky-700 hover:text-sky-700"
                                          : "cursor-not-allowed border-line bg-cloud text-muted/40",
                                )}
                              >
                                {target}
                              </button>
                            );
                          })}
                        </div>

                        <p className="num text-xs text-muted sm:text-right">
                          <span className="font-bold text-ink sm:hidden">{pts} poin · </span>
                          {canAdd
                            ? `+1 suara perlu ${nextCost} poin`
                            : v >= MAX_VOTES_PER_PROPOSAL
                              ? "Maksimal 10 suara"
                              : "Sisa poin belum cukup"}
                        </p>
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </div>
        </div>

        {/* Kolom Kanan Sticky: Papan 100 Kotak Poin + Bukti + Urutan */}
        <aside className="flex flex-col gap-5 lg:sticky lg:top-[150px]">
          <div data-guide="poin" className="flex flex-col gap-5 rounded-[var(--radius-card)] bg-sky-700 p-5 text-white shadow-soft sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold tracking-wider text-white/75 uppercase">Poin keluarga terpakai</p>
                <p className="num mt-1 text-4xl leading-none font-bold tracking-tight">
                  {used}
                  <span className="text-xl font-semibold text-white/65">/{quota}</span>
                </p>
              </div>
              <span
                className={cx(
                  "num rounded-lg px-3 py-1.5 text-sm font-bold",
                  remaining === 0 ? "bg-scarlet text-white" : "bg-white/15 text-white ring-1 ring-inset ring-white/25",
                )}
              >
                Sisa {remaining} poin
              </span>
            </div>

            {/* Grid 10x10 kotak seragam */}
            <div className="space-y-2.5">
              <div
                className="grid grid-cols-10 gap-1 sm:gap-1.5"
                role="img"
                aria-label={`${used} dari ${quota} kotak poin terpakai, tersisa ${remaining} poin`}
              >
                {Array.from({ length: matrixRows * 10 }, (_, idx) => {
                  if (idx >= matrixTotal) {
                    return <span key={idx} className="aspect-square" />;
                  }
                  const isFilled = idx < used;
                  const isPreview = !isFilled && idx < used + previewExtra;
                  return (
                    <span
                      key={idx}
                      className={cx(
                        "aspect-square rounded-[4px] transition-colors duration-150",
                        isFilled
                          ? "bg-white shadow-[0_1px_2px_rgb(11_31_51/0.14)]"
                          : isPreview
                            ? "border-2 border-white bg-white/25"
                            : "border border-white/20 bg-sky-800/55",
                      )}
                    />
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-white/90" aria-live="polite">
                {previewProposal && previewExtra > 0 ? (
                  <span className="num font-medium">
                    +{previewExtra} kotak bergaris untuk “{previewProposal.title}”
                  </span>
                ) : (
                  <div className="flex flex-wrap items-center gap-3.5">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="inline-block size-3 rounded-[3px] bg-white" /> Terpakai
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="inline-block size-3 rounded-[3px] border-2 border-white bg-white/25" /> Akan dipakai
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="inline-block size-3 rounded-[3px] border border-white/25 bg-sky-800/55" /> Tersisa
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Patokan poin dalam 5 kotak seragam */}
            <div className="border-t border-white/20 pt-4">
              <p className="mb-2.5 text-xs font-semibold text-white/80">Patokan poin per jumlah suara:</p>
              <div className="grid grid-cols-5 gap-1.5" aria-label="Patokan poin untuk 1 sampai 5 suara">
                {SCALE_STEPS.map((s) => {
                  const p = s * s;
                  const current = highlightedVotes === s;
                  return (
                    <div
                      key={s}
                      className={cx(
                        "num flex flex-col items-center justify-center rounded-lg px-1 py-2 text-center transition",
                        current
                          ? "bg-white font-bold text-sky-800 shadow-xs"
                          : "bg-sky-800/55 text-white ring-1 ring-inset ring-white/15",
                      )}
                    >
                      <span className="text-sm leading-tight font-bold">{p} poin</span>
                      <span className={cx("mt-0.5 text-[11px] leading-tight", current ? "text-sky-700" : "text-white/75")}>
                        {s} suara
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {canVote ? (
              <div className="hidden flex-col gap-2 border-t border-white/20 pt-4 lg:flex">
                <Button
                  variant="primary"
                  size="lg"
                  data-guide="simpan"
                  disabled={!dirty || !!busy}
                  onClick={() => setPanel("check")}
                  className="w-full"
                >
                  {ballot?.receiptHash ? "Simpan perubahan" : "Simpan pilihan saya"}
                </Button>
                {dirty ? (
                  <button
                    type="button"
                    onClick={() => setAlloc(saved)}
                    className="inline-flex min-h-10 items-center justify-center gap-2 text-sm font-semibold text-white/85 hover:text-white"
                  >
                    <RotateCcw className="size-3.5" /> Kembalikan ke pilihan sebelumnya
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>

          {ballot?.receiptHash ? (
            <Card data-guide="bukti" className="p-5">
              <p className="flex items-center gap-2 text-sm font-bold">
                <Receipt className="size-4 text-sky-700" /> Bukti pilihan Anda
              </p>
              <p className="mt-1 text-sm text-muted">
                Disimpan pada {formatDateTime(ballot.submittedAt)}. Setelah pemilihan ditutup, buka halaman Hasil Suara lalu cek suara Anda.
              </p>
              <HashBadge hash={ballot.receiptHash} className="mt-3" />
            </Card>
          ) : null}

          <Card className="p-5">
            <div className="flex items-center justify-between">
              <p className="flex items-center gap-2 text-sm font-bold">
                <Trophy className="size-4 text-sky-700" /> Urutan suara saat ini
              </p>
              {dirty && canVote ? (
                <span className="rounded-md bg-warn-50 px-2 py-0.5 text-xs font-semibold text-warn">belum disimpan</span>
              ) : (
                <span className="flex items-center gap-1 text-xs font-semibold text-ok">
                  <BadgeCheck className="size-3.5" /> tersimpan
                </span>
              )}
            </div>
            <ol className="mt-4 flex flex-col gap-3">
              {live.map((p) => (
                <li key={p.id} className="grid grid-cols-[1.75rem_1fr_2.5rem] items-center gap-2 text-sm">
                  <span className="num text-xs font-bold text-muted">#{p.rankOrder}</span>
                  <div className="min-w-0">
                    <p className="truncate font-medium">{p.title}</p>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-[3px] bg-cloud">
                      <div
                        className="h-full rounded-[3px] bg-sky-700 transition-all duration-500"
                        style={{ width: `${(p.qvTotalVotes / maxVotes) * 100}%` }}
                      />
                    </div>
                  </div>
                  <span className="num text-right font-semibold">{p.qvTotalVotes}</span>
                </li>
              ))}
            </ol>
            <p className="mt-4 text-xs text-muted">
              Jika jumlah suara sama, usulan yang dipilih lebih banyak keluarga dan biayanya lebih hemat ditempatkan lebih atas.
            </p>
          </Card>
        </aside>
      </div>

      {/* HP: sisa poin & tombol simpan selalu terlihat tanpa harus menggulir ke bawah. Footer memberi ruang untuk bilah ini. */}
      {canVote ? (
        <div data-bottom-bar className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white shadow-lift lg:hidden print:hidden">
          <div className="gutter flex items-center justify-between gap-4 py-3">
            <p data-guide="poin-hp" className="leading-tight" aria-live="polite">
              <span className="block text-sm text-muted">Sisa poin</span>
              <span className={cx("num text-2xl font-bold", remaining === 0 ? "text-scarlet-700" : "text-sky-700")}>
                {remaining}
              </span>
              <span className="num text-sm text-muted"> dari {quota}</span>
            </p>
            <Button
              variant="primary"
              size="lg"
              data-guide="simpan"
              disabled={!dirty || !!busy}
              onClick={() => setPanel("check")}
              className="flex-1 sm:flex-none"
            >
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
              <p className="mt-2 text-base text-muted">
                Anda tidak perlu melakukan apa-apa lagi. Kalau berubah pikiran, pilihan masih bisa diubah selama pemilihan belum ditutup.
              </p>
            </div>
            {ballot?.receiptHash ? (
              <div data-guide="bukti-panel" className="rounded-2xl border border-line bg-white p-4">
                <p className="text-base font-bold">Bukti pilihan Anda</p>
                <p className="mt-1 mb-3 text-sm text-muted">
                  Tidak perlu dicatat manual. Setelah pemilihan ditutup, masuk lagi dengan kartu yang sama lalu cek di halaman Hasil Suara.
                </p>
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
          <div data-guide="periksa" className="flex flex-col gap-5 p-6">
            {chosen.length > 0 ? (
              <>
                <p className="text-base text-muted">Anda memilih {chosen.length} usulan. Apakah sudah benar?</p>
                <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
                  {chosen.map((p) => {
                    const v = alloc[p.id] ?? 0;
                    return (
                      <li key={p.id} className="flex items-center justify-between gap-4 p-4">
                        <span className="text-base font-semibold">{p.title}</span>
                        <span className="num shrink-0 text-right">
                          <span className="block text-base font-bold text-sky-700">{v} suara</span>
                          <span className="block text-xs text-muted">{v * v} poin</span>
                        </span>
                      </li>
                    );
                  })}
                </ul>
                {remaining > 0 ? <p className="text-base text-muted">Masih ada sisa {remaining} poin. Tidak harus dihabiskan.</p> : null}
              </>
            ) : (
              <p className="text-base">Anda belum memilih usulan apa pun. Kalau disimpan, pilihan sebelumnya akan dikosongkan.</p>
            )}
            <Button variant="primary" size="lg" data-guide="periksa-simpan" disabled={!!busy} onClick={() => void save()}>
              {busy ? <Loader2 className="size-5 animate-spin" /> : null} Ya, simpan pilihan <ArrowRight className="size-5" />
            </Button>
            <Button variant="outline" size="lg" disabled={!!busy} onClick={closePanel}>
              Belum, saya mau ubah lagi
            </Button>
          </div>
        )}
      </Drawer>

      {isSandbox && canVote && proposals.length > 1 ? (
        <VotingGuide
          key={guide.run}
          cycleId={id}
          regionName={cycle.region.name}
          titles={[proposals[0]!.title, proposals[1]!.title]}
          votes={[alloc[proposals[0]!.id] ?? 0, alloc[proposals[1]!.id] ?? 0]}
          quota={quota}
          remaining={remaining}
          panel={panel}
          dirty={dirty}
          saving={busy === "save"}
        />
      ) : null}
    </>
  );
}

/** Petunjuk singkat tiga langkah; rincian hitungan poin disembunyikan agar tidak membingungkan. */
function HowToVote({ quota }: { quota: number }) {
  return (
    <Card className="p-5 md:p-6">
      <h2 className="text-lg font-bold">Caranya mudah</h2>
      <ol className="mt-3 grid gap-3 md:grid-cols-3">
        {[
          "Baca daftar usulan di bawah.",
          "Ketuk kotak angka 1–10 atau tombol + untuk memberi suara.",
          "Tekan tombol merah “Simpan pilihan”.",
        ].map((t, i) => (
          <li key={t} className="flex items-start gap-3 text-base">
            <span className="num flex size-8 shrink-0 items-center justify-center rounded-lg bg-sky-700 font-bold text-white">
              {i + 1}
            </span>
            <span className="pt-0.5">{t}</span>
          </li>
        ))}
      </ol>
      <details className="mt-4 border-t border-line pt-3">
        <summary className="min-h-11 cursor-pointer content-center text-base font-semibold text-sky-700">
          Bagaimana poin dihitung?
        </summary>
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
  return Object.fromEntries(
    Object.entries(a)
      .filter(([, v]) => v > 0)
      .sort(([x], [y]) => x.localeCompare(y)),
  );
}
