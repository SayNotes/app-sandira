"use client";

import { useState } from "react";
import { CheckCircle2, Download, FileJson, Lock, ShieldAlert, ShieldCheck, XCircle } from "lucide-react";
import { CATEGORY_LABELS } from "@sandira/shared/enums";
import { demo } from "@/lib/demo/store";
import { can, rankedProposals, recomputeV1Hash, v1CanonicalJson } from "@/lib/demo/logic";
import { formatDateTime, formatNumber, formatRupiah } from "@/lib/format";
import { Button, Card, inputClass, cx } from "@/components/ui";
import { useCycleCtx } from "../cycle-shell";
import { HashBadge, Notice, PageHeader, RoleGate, useAction } from "../kit";

function download(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

export function V1View() {
  const { cycle, role } = useCycleCtx();
  const { busy, run } = useAction();
  const [agree, setAgree] = useState(false);
  const [check, setCheck] = useState<null | "ok" | "fail">(null);
  const [receipt, setReceipt] = useState("");
  const [receiptResult, setReceiptResult] = useState<null | boolean>(null);
  const ranked = rankedProposals(cycle);
  const ballots = cycle.v1?.ballotCount ?? cycle.simulatedBallots + (cycle.ballot.receipt ? 1 : 0);

  const csv = () =>
    [
      "peringkat,kode,judul,kategori,lokasi,estimasi_biaya,total_suara,jumlah_pemilih",
      ...ranked.map((p) => [p.rankOrder, p.code, `"${p.title.replace(/"/g, '""')}"`, p.category, p.locationTag, p.estBudget, p.qvTotalVotes, p.qvVoterCount].join(",")),
    ].join("\n");

  return (
    <>
      <PageHeader
        kicker={<><span>Commit V1</span><span className="rounded bg-cloud px-1.5 font-mono text-[10px] text-muted">F-09</span></>}
        title={cycle.v1 ? "Hasil voting sudah dikunci" : "Kunci hasil voting menjadi Commit V1"}
        desc="Commit V1 adalah daftar prioritas hasil voting yang dibekukan. Sidik jari SHA-256 membuat perubahan sekecil apa pun langsung ketahuan."
      />

      <div className="gutter flex flex-col gap-6 py-6">
        {cycle.v1 ? (
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            <Card className="relative overflow-clip border-0 bg-ink p-6 text-white md:p-8 xl:col-span-8">
              <div className="pointer-events-none absolute -right-10 -bottom-24 size-72 rounded-full bg-sky/20 blur-2xl" />
              <div className="flex flex-wrap items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-xl bg-sky">
                  <Lock className="size-5" />
                </span>
                <div>
                  <p className="font-bold">Commit V1 · {cycle.region.name} {cycle.year}</p>
                  <p className="text-sm text-white/60">Dikunci {formatDateTime(cycle.v1.lockedAt)}</p>
                </div>
              </div>
              <p className="mt-6 text-xs font-semibold tracking-[0.16em] text-white/55 uppercase">Hash SHA-256</p>
              <p className="mt-2 font-mono text-lg leading-relaxed break-all text-sky-200 md:text-xl">{cycle.v1.hash}</p>
              <dl className="mt-6 grid grid-cols-3 gap-4 border-t border-white/10 pt-5 text-sm">
                <div>
                  <dt className="text-white/55">Usulan</dt>
                  <dd className="num text-xl font-bold">{ranked.length}</dd>
                </div>
                <div>
                  <dt className="text-white/55">Surat suara</dt>
                  <dd className="num text-xl font-bold">{formatNumber(cycle.v1.ballotCount)}</dd>
                </div>
                <div>
                  <dt className="text-white/55">Kuota / KK</dt>
                  <dd className="num text-xl font-bold">{cycle.creditQuota} kredit</dd>
                </div>
              </dl>
              <div className="mt-6 flex flex-wrap gap-2">
                <Button
                  variant="sky"
                  size="sm"
                  onClick={async () => {
                    const h = await recomputeV1Hash(cycle);
                    setCheck(h === cycle.v1!.hash ? "ok" : "fail");
                  }}
                >
                  <ShieldCheck className="size-4" /> Hitung ulang hash
                </Button>
                <Button variant="light" size="sm" onClick={() => download(`commit-v1-${cycle.id}.json`, v1CanonicalJson(cycle) ?? "", "application/json")}>
                  <FileJson className="size-4" /> JSON kanonis
                </Button>
                <Button variant="light" size="sm" onClick={() => download(`commit-v1-${cycle.id}.csv`, csv(), "text/csv")}>
                  <Download className="size-4" /> CSV
                </Button>
              </div>
              {check ? (
                <p className={cx("mt-4 flex items-center gap-2 text-sm font-semibold", check === "ok" ? "text-sky-200" : "text-scarlet")}>
                  {check === "ok" ? <CheckCircle2 className="size-4" /> : <ShieldAlert className="size-4" />}
                  {check === "ok" ? "Hash dihitung ulang dari data dan cocok. Commit V1 utuh." : "Hash tidak cocok. Data V1 telah berubah!"}
                </p>
              ) : null}
            </Card>

            <Card className="p-6 xl:col-span-4">
              <p className="font-bold">Cek bukti suara</p>
              <p className="mt-1 text-sm text-muted">Tempel kode bukti suara untuk memastikan suara Anda ikut terhitung dalam Commit V1.</p>
              <form
                className="mt-4 flex flex-col gap-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  setReceiptResult(cycle.v1!.receipts.includes(receipt.trim().toLowerCase()));
                }}
              >
                <input value={receipt} onChange={(e) => setReceipt(e.target.value)} placeholder="64 karakter heksadesimal" className={cx(inputClass, "font-mono text-xs")} />
                <div className="flex gap-2">
                  <Button variant="dark" size="sm" type="submit" disabled={receipt.trim().length < 8}>
                    Periksa
                  </Button>
                  {cycle.ballot.receipt ? (
                    <Button variant="outline" size="sm" onClick={() => setReceipt(cycle.ballot.receipt!)}>
                      Pakai bukti saya
                    </Button>
                  ) : null}
                </div>
              </form>
              {receiptResult !== null ? (
                <p className={cx("mt-4 flex items-start gap-2 rounded-xl p-3 text-sm font-medium", receiptResult ? "bg-ok-50 text-ok" : "bg-scarlet-50 text-scarlet-700")}>
                  {receiptResult ? <CheckCircle2 className="mt-0.5 size-4 shrink-0" /> : <XCircle className="mt-0.5 size-4 shrink-0" />}
                  {receiptResult ? "Ditemukan. Surat suara ini tercatat di Commit V1." : "Tidak ditemukan di Commit V1."}
                </p>
              ) : null}
              <p className="mt-5 text-xs text-muted">{cycle.v1.receipts.length} bukti tercatat (surat suara simulasi digabung menjadi satu bukti).</p>
            </Card>
          </div>
        ) : cycle.status === "VOTING" ? (
          <>
            <RoleGate role={role} capability="lockV1" what="Mengunci Commit V1" />
            {can(role, "lockV1") ? (
              <Card className="grid gap-6 p-6 md:grid-cols-[1fr_auto] md:items-center md:p-8">
                <div>
                  <p className="text-lg font-bold">Siap mengunci {ranked.length} usulan dari {formatNumber(ballots)} surat suara?</p>
                  <p className="mt-1 text-sm text-muted">Voting akan ditutup. Peringkat, total suara, dan daftar bukti suara dibekukan lalu di-hash. Tindakan ini tidak bisa dibatalkan.</p>
                  <label className="mt-4 flex items-center gap-2.5 text-sm font-medium">
                    <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="size-4 accent-[#2C99D6]" />
                    Saya paham hasil voting tidak bisa diubah setelah dikunci.
                  </label>
                </div>
                <Button variant="primary" size="lg" disabled={!agree || !!busy} onClick={() => run("lock", () => demo.lockV1(cycle.id), "Commit V1 dikunci. Hash SHA-256 diterbitkan.")}>
                  <Lock className="size-4" /> Kunci Commit V1
                </Button>
              </Card>
            ) : null}
          </>
        ) : (
          <Notice tone="info" title="Voting belum dibuka.">Commit V1 baru bisa dikunci setelah warga memberi suara.</Notice>
        )}

        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <p className="font-bold">{cycle.v1 ? "Isi Commit V1 (urutan final)" : "Pratinjau urutan yang akan dikunci"}</p>
            {cycle.v1 ? <HashBadge hash={cycle.v1.hash} label="V1" /> : null}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="bg-cloud text-xs font-semibold tracking-wide text-muted uppercase">
                <tr>
                  <th className="px-5 py-3">Pkt</th>
                  <th className="px-5 py-3">Kode</th>
                  <th className="px-5 py-3">Usulan</th>
                  <th className="px-5 py-3">Kategori</th>
                  <th className="px-5 py-3">Lokasi</th>
                  <th className="px-5 py-3 text-right">Estimasi</th>
                  <th className="px-5 py-3 text-right">Suara</th>
                  <th className="px-5 py-3 text-right">Pemilih</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {ranked.map((p) => (
                  <tr key={p.id} className={cx(p.rankOrder <= 10 && "bg-sky-50/40")}>
                    <td className="num px-5 py-3.5 font-bold">#{p.rankOrder}</td>
                    <td className="px-5 py-3.5 font-mono text-xs text-muted">{p.code}</td>
                    <td className="px-5 py-3.5 font-semibold">{p.title}</td>
                    <td className="px-5 py-3.5">{CATEGORY_LABELS[p.category]}</td>
                    <td className="px-5 py-3.5">{p.locationTag}</td>
                    <td className="num px-5 py-3.5 text-right">{formatRupiah(p.estBudget)}</td>
                    <td className="num px-5 py-3.5 text-right font-bold">{p.qvTotalVotes}</td>
                    <td className="num px-5 py-3.5 text-right">{p.qvVoterCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="border-t border-line px-5 py-3 text-xs text-muted">Baris bertanda biru = 10 usulan teratas yang dipakai menghitung Skor Kepatuhan Aspirasi.</p>
        </Card>
      </div>
    </>
  );
}
