"use client";

import { useState } from "react";
import { CheckCircle2, Download, FileJson, Lock, ShieldAlert, ShieldCheck, XCircle } from "lucide-react";
import { CATEGORY_LABELS } from "@sandira/shared/enums";
import { apiDownload, apiSend } from "@/lib/api/client";
import { useBallot, useLeaderboard, useV1 } from "@/lib/api/hooks";
import { sha256Hex } from "@/lib/crypto";
import { isDemoRegion } from "@/lib/demo";
import { formatDateTime, formatNumber, formatRupiah } from "@/lib/format";
import { Button, Card, inputClass, cx } from "@/components/ui";
import { useCycleCtx } from "../cycle-shell";
import { ContentLoading, HashBadge, Notice, PageHeader, RoleGate, useAction } from "../kit";

export function V1View() {
  const { id, cycle, role, can, isSandbox, refresh } = useCycleCtx();
  const { busy, run } = useAction();
  const [agree, setAgree] = useState(false);
  const [check, setCheck] = useState<null | "ok" | "fail">(null);
  const [receipt, setReceipt] = useState("");
  const [receiptResult, setReceiptResult] = useState<null | boolean>(null);
  const locked = Boolean(cycle.v1Hash);
  const v1Q = useV1(id, locked);
  const v1 = v1Q.data ?? null;
  const board = useLeaderboard(id);
  const ballot = useBallot(id, role === "WARGA");
  const myReceipt = ballot.data?.receiptHash ?? null;
  const ranked = v1
    ? v1.snapshot.proposals.map((p) => ({ key: p.code, rank: p.rank, code: p.code, title: p.title, category: p.category, location: p.location, estBudget: p.estBudget, votes: p.totalVotes, voters: p.voterCount }))
    : (board.data?.items ?? []).map((p) => ({ key: p.id, rank: p.rank, code: p.code, title: p.title, category: p.category, location: p.locationTag, estBudget: p.estBudget, votes: p.totalVotes, voters: p.voterCount }));
  const ballots = v1?.ballotCount ?? cycle.stats.ballotCount;

  const checkReceipt = (code: string) =>
    run("receipt", async () => {
      const out = await apiSend<{ included: boolean }>("POST", `/api/cycles/${id}/v1/receipt-check`, { receiptHash: code.trim().toLowerCase() });
      setReceiptResult(out.included);
    });

  /** Verifikasi mandiri: unduh data resmi dari server lalu cek segel keasliannya di browser. */
  const recompute = async () => {
    const res = await fetch(`/api/cycles/${id}/v1/export?format=json`, { cache: "no-store" });
    if (!res.ok) throw new Error("Data hasil suara warga belum bisa diunduh. Silakan coba lagi.");
    const hash = await sha256Hex(await res.text());
    setCheck(hash === cycle.v1Hash ? "ok" : "fail");
  };

  const header = (
    <PageHeader
      kicker="Hasil Suara Warga"
      title={locked ? "Hasil pilihan warga sudah dikunci aman" : "Kunci hasil pemungutan suara warga"}
    />
  );

  if (locked && v1Q.isPending) {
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

      <div className="gutter flex flex-col gap-6 py-6">
        {locked && v1 ? (
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            <Card className="relative overflow-clip border-0 bg-ink p-6 text-white md:p-8 xl:col-span-8">
              <div className="pointer-events-none absolute -right-10 -bottom-24 size-72 rounded-full bg-sky/20 blur-2xl" />
              <div className="flex flex-wrap items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-xl bg-sky">
                  <Lock className="size-5" />
                </span>
                <div>
                  <p className="font-bold">Hasil Suara Warga · {cycle.region.name} {cycle.year}</p>
                  <p className="text-sm text-white/60">Dikunci pada {formatDateTime(v1.lockedAt)}</p>
                </div>
              </div>
              <p className="mt-6 text-xs font-semibold tracking-[0.16em] text-white/55 uppercase">Kode Segel Keaslian</p>
              <p className="mt-2 font-mono text-lg leading-relaxed break-all text-sky-200 md:text-xl">{v1.v1Hash}</p>
              <dl className="mt-6 grid grid-cols-3 gap-3 border-t border-white/10 sm:gap-4 pt-5 text-sm">
                <div>
                  <dt className="text-white/55">Jumlah usulan</dt>
                  <dd className="num text-xl font-bold">{ranked.length}</dd>
                </div>
                <div>
                  <dt className="text-white/55">Keluarga memilih</dt>
                  <dd className="num text-xl font-bold">{formatNumber(v1.ballotCount)}</dd>
                </div>
                <div>
                  <dt className="text-white/55">Jatah / keluarga</dt>
                  <dd className="num text-xl font-bold">{cycle.creditQuota} poin</dd>
                </div>
              </dl>
              <div className="mt-6 grid gap-2 sm:flex sm:flex-wrap">
                <Button variant="sky" size="sm" disabled={!!busy} onClick={() => run("rehash", recompute)}>
                  <ShieldCheck className="size-4" /> Cek keaslian segel
                </Button>
                <Button variant="light" size="sm" onClick={() => run("json", () => apiDownload(`/api/cycles/${id}/v1/export?format=json`, `sandira-hasil-suara-${id.slice(0, 8)}.json`))}>
                  <FileJson className="size-4" /> Unduh Data Lengkap
                </Button>
                <Button variant="light" size="sm" onClick={() => run("csv", () => apiDownload(`/api/cycles/${id}/v1/export?format=csv`, `sandira-hasil-suara-${id.slice(0, 8)}.csv`))}>
                  <Download className="size-4" /> Unduh Tabel Excel (CSV)
                </Button>
              </div>
              {check ? (
                <p className={cx("mt-4 flex items-start gap-2 text-sm font-semibold", check === "ok" ? "text-sky-200" : "text-scarlet")}>
                  {check === "ok" ? <CheckCircle2 className="size-4" /> : <ShieldAlert className="size-4" />}
                  {check === "ok" ? "Data berhasil diperiksa ulang langsung di perangkat Anda dan kode segelnya cocok. Hasil suara warga terbukti asli dan belum berubah." : "Perhatian: Kode segel tidak cocok! Ada perubahan pada data hasil suara."}
                </p>
              ) : null}
            </Card>

            <Card className="p-6 xl:col-span-4">
              <p className="text-lg font-bold">Apakah suara keluarga saya dihitung?</p>
              {myReceipt ? (
                <>
                  <p className="mt-1 text-base text-muted">Tekan tombol ini untuk memastikannya.</p>
                  <Button variant="dark" size="lg" className="mt-4 w-full" disabled={busy === "receipt"} onClick={() => void checkReceipt(myReceipt)}>
                    Cek suara saya
                  </Button>
                </>
              ) : (
              <>
              <p className="mt-1 text-sm text-muted">Masuk dengan kartu kode Anda, atau tempel kode bukti yang Anda salin setelah memilih.</p>
              <form
                className="mt-4 flex flex-col gap-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  void checkReceipt(receipt);
                }}
              >
                <input value={receipt} onChange={(e) => setReceipt(e.target.value)} aria-label="Kode bukti pilihan" placeholder="Tempel kode bukti di sini…" className={cx(inputClass, "font-mono text-xs")} />
                <div className="flex gap-2">
                  <Button variant="dark" size="sm" type="submit" className="max-sm:flex-1" disabled={receipt.trim().length !== 64 || busy === "receipt"}>
                    Cek sekarang
                  </Button>
                </div>
              </form>
              </>
              )}
              {receiptResult !== null ? (
                <p className={cx("mt-4 flex items-start gap-2 rounded-xl p-3 text-sm font-medium", receiptResult ? "bg-ok-50 text-ok" : "bg-scarlet-50 text-scarlet-700")}>
                  {receiptResult ? <CheckCircle2 className="mt-0.5 size-4 shrink-0" /> : <XCircle className="mt-0.5 size-4 shrink-0" />}
                  {receiptResult ? "Tercatat! Suara keluarga Anda sudah masuk dalam perhitungan resmi." : "Kode ini belum ditemukan dalam daftar hasil suara yang dikunci."}
                </p>
              ) : null}
              {/* Suara desa contoh sebagian besar data jadi, tanpa surat suara satu per satu. Jumlahnya tidak akan cocok dengan "Keluarga memilih". */}
              {isDemoRegion(cycle.region.name, cycle.region.district) ? null : (
                <p className="mt-5 text-xs text-muted">{formatNumber(v1.snapshot.receipts.length)} tanda terima suara keluarga tercatat resmi.</p>
              )}
            </Card>
          </div>
        ) : locked ? (
          <div className="h-64 animate-pulse rounded-2xl bg-line/40" />
        ) : cycle.status === "VOTING" ? (
          <>
            {!can("v1.lock") ? <RoleGate role={role} capability="v1.lock" what="Mengunci hasil suara warga" isSandbox={isSandbox} cycleId={id} /> : null}
            {can("v1.lock") ? (
              <Card className="grid gap-6 p-6 md:grid-cols-[1fr_auto] md:items-center md:p-8">
                <div>
                  <p className="text-lg font-bold">Siap mengunci {ranked.length} usulan dari {formatNumber(ballots)} keluarga pemilih?</p>
                  <p className="mt-1 text-sm text-muted">Pemungutan suara akan ditutup secara permanen. Urutan usulan, jumlah suara, dan daftar tanda terima warga akan disegel agar tidak bisa diubah lagi.</p>
                  <label className="mt-4 flex items-start gap-3 text-sm font-medium">
                    <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-sky" />
                    Saya mengerti hasil suara warga tidak bisa diubah lagi setelah dikunci.
                  </label>
                </div>
                <Button variant="primary" size="lg" disabled={!agree || !!busy} onClick={() =>
                    run(
                      "lock",
                      async () => {
                        await apiSend("POST", `/api/cycles/${id}/lock-v1`);
                        await refresh();
                      },
                      "Hasil suara warga berhasil dikunci dan diberi kode segel keaslian.",
                    )
                  }>
                  <Lock className="size-4" /> Kunci Hasil Suara
                </Button>
              </Card>
            ) : null}
          </>
        ) : (
          <Notice tone="info" title="Pemungutan suara belum dibuka.">Hasil suara baru bisa dikunci setelah warga selesai memilih.</Notice>
        )}

        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center gap-2 justify-between border-b border-line px-4 py-4 lg:px-5">
            <p className="font-bold">{locked ? "Urutan Resmi Hasil Pilihan Warga" : "Urutan Sementara Sebelum Dikunci"}</p>
            {cycle.v1Hash ? <HashBadge hash={cycle.v1Hash} label="Segel Suara" /> : null}
          </div>
          <ol className="divide-y divide-line lg:hidden">
            {ranked.map((p) => (
              <li key={p.key} className={cx("flex gap-3 px-4 py-4", p.rank <= 10 && "bg-sky-50/40")}>
                <span className="num w-8 shrink-0 text-base font-bold text-sky-700">#{p.rank}</span>
                <div className="min-w-0 flex-1">
                  <p className="leading-snug font-semibold">{p.title}</p>
                  <p className="mt-1 text-xs text-muted">
                    {p.location} · {CATEGORY_LABELS[p.category]}
                  </p>
                  <p className="num mt-0.5 text-xs text-muted">{formatRupiah(p.estBudget)}</p>
                </div>
                <p className="num shrink-0 text-right text-xs text-muted">
                  <span className="block text-base font-bold text-ink">{p.votes} suara</span>
                  {p.voters} keluarga
                </p>
              </li>
            ))}
          </ol>
          <div className="hidden overflow-x-auto lg:block">
            <table className="w-full text-left text-sm">
              <thead className="bg-cloud text-xs font-semibold tracking-wide text-muted uppercase">
                <tr>
                  <th className="px-5 py-3">Urutan</th>
                  <th className="px-5 py-3">Nomor</th>
                  <th className="px-5 py-3">Usulan Kegiatan</th>
                  <th className="px-5 py-3">Bidang</th>
                  <th className="px-5 py-3">Lokasi</th>
                  <th className="px-5 py-3 text-right">Perkiraan Biaya</th>
                  <th className="px-5 py-3 text-right">Total Suara</th>
                  <th className="px-5 py-3 text-right">Keluarga</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {ranked.map((p) => (
                  <tr key={p.key} className={cx(p.rank <= 10 && "bg-sky-50/40")}>
                    <td className="num px-5 py-3.5 font-bold">#{p.rank}</td>
                    <td className="px-5 py-3.5 font-mono text-xs text-muted">{p.code}</td>
                    <td className="px-5 py-3.5 font-semibold">{p.title}</td>
                    <td className="px-5 py-3.5">{CATEGORY_LABELS[p.category]}</td>
                    <td className="px-5 py-3.5">{p.location}</td>
                    <td className="num px-5 py-3.5 text-right">{formatRupiah(p.estBudget)}</td>
                    <td className="num px-5 py-3.5 text-right font-bold">{p.votes}</td>
                    <td className="num px-5 py-3.5 text-right">{p.voters}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="border-t border-line px-5 py-3 text-xs text-muted">Baris berwarna biru muda adalah 10 usulan teratas pilihan warga yang menjadi patokan penilaian kesesuaian anggaran desa.</p>
        </Card>
      </div>
    </>
  );
}
