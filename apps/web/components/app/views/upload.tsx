"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { AlertTriangle, ArrowRight, CheckCircle2, Download, FileSpreadsheet, FileWarning, Loader2, UploadCloud, Wand2 } from "lucide-react";
import type { ColumnMapping, Category } from "@sandira/shared";
import { CATEGORY_LABELS } from "@sandira/shared/enums";
import { apiForm, apiSend, errorMessage } from "@/lib/api/client";
import { useSession } from "@/lib/api/hooks";
import type { V2CommitResult, V2Preview } from "@/lib/api/types";
import { formatRupiah } from "@/lib/format";
import { Button, Card, Field, inputClass, cx } from "@/components/ui";
import { useCycleCtx } from "../cycle-shell";
import { useGuide } from "../guide";
import { HashBadge, Notice, PageHeader, RoleGate, useAction } from "../kit";
import { UploadGuide } from "./upload-guide";

type PreviewResponse = V2Preview;

const FIELDS: Array<{ key: keyof ColumnMapping; label: string; required?: boolean }> = [
  { key: "title", label: "Nama kegiatan", required: true },
  { key: "budget", label: "Nilai anggaran (Rp)", required: true },
  { key: "refCode", label: "Nomor usulan" },
  { key: "category", label: "Bidang kegiatan" },
  { key: "location", label: "Lokasi" },
  { key: "kind", label: "Jenis (Usulan/Rutin/Wajib)" },
  { key: "fundingSource", label: "Sumber dana" },
];

export function UploadView() {
  const { id, cycle, role, can, isSandbox, refresh } = useCycleCtx();
  const { session } = useSession();
  const caseSlug = isSandbox ? (session.caseSlug ?? null) : null;
  const router = useRouter();
  const { busy, run } = useAction();
  const guide = useGuide();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<PreviewResponse | null>(null);
  const [mapping, setMapping] = useState<Record<string, string | null | undefined>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);

  const statusOk = cycle.status === "LOCKED" || cycle.status === "DIFFED";
  const allowed = can("v2.upload") && statusOk;

  async function send(f: File, map?: Record<string, string | null | undefined>) {
    setLoading(true);
    setError(null);
    try {
      const body = new FormData();
      body.append("file", f);
      if (map) body.append("mapping", JSON.stringify(map));
      const json = await apiForm<PreviewResponse>(`/api/cycles/${id}/upload-v2/preview`, body);
      setFile(f);
      setPreview(json);
      setMapping(json.effectiveMapping);
    } catch (e) {
      setPreview(null);
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }

  async function loadSample(broken: boolean) {
    if (!caseSlug) return;
    const res = await fetch(`/templates/${caseSlug}-v2.csv`);
    if (!res.ok) {
      setError("File contoh tidak ditemukan. Silakan unduh contoh tabel di bagian petunjuk.");
      return;
    }
    let csv = await res.text();
    if (broken) {
      const lines = csv.split("\n");
      // Dua galat yang umum: pagu ditulis huruf, dan jenis kegiatan tidak dikenal.
      lines[2] = lines[2]!.replace(/,(\d+),(USULAN|RUTIN|WAJIB),/, ",seratus juta,$2,");
      lines[4] = lines[4]!.replace(/,(USULAN|RUTIN|WAJIB),/, ",HIBAH,");
      csv = lines.join("\n");
    }
    void send(new File([csv], `${caseSlug}-v2${broken ? "-bermasalah" : ""}.csv`, { type: "text/csv" }));
  }

  const errorCells = new Set((preview?.errors ?? []).map((e) => `${e.row}::${e.column}`));
  const errorRows = new Set((preview?.errors ?? []).map((e) => e.row));
  const mappedHeaders = FIELDS.map((f) => ({ field: f, header: mapping[f.key] ?? null })).filter((m) => m.header);

  const afterCommit = async () => {
    if (guide.active) return guide.advance("Membandingkan dengan usulan warga…", `/c/${id}/diff`, refresh);
    await refresh();
    router.push(`/c/${id}/diff`);
  };

  const confirm = async () => {
    if (!preview) return;
    const done = await run(
      "import",
      async () => {
        const result = await apiSend<V2CommitResult>("POST", `/api/cycles/${id}/upload-v2`, { uploadKey: preview.uploadKey, mapping });
        return result;
      },
      "Dokumen anggaran akhir tersimpan dan selesai dibandingkan dengan usulan warga.",
    );
    if (done) await afterCommit();
  };

  const commitSample = async () => {
    const done = await run("sample", () => apiSend<V2CommitResult>("POST", `/api/cycles/${id}/upload-v2`, { sample: true }), "Contoh anggaran akhir desa disimpan dan selesai dibandingkan.");
    if (done) await afterCommit();
  };

  const step = !preview ? 1 : preview.errors.length > 0 ? 2 : 3;

  return (
    <>
      <PageHeader
        kicker="Anggaran Akhir Desa"
        title="Unggah dokumen anggaran akhir (APBDes)"
      >
        <ol className="mt-5 grid grid-cols-3 gap-2 md:mt-6">
          {["Pilih file tabel", "Pasangkan judul kolom", "Periksa & simpan"].map((s, i) => (
            <li key={s} className={cx("flex flex-col items-center gap-1.5 rounded-xl border px-2 py-2.5 text-center text-xs leading-snug font-semibold sm:flex-row sm:gap-3 sm:px-4 sm:py-3 sm:text-left sm:text-sm", step === i + 1 ? "border-sky bg-sky-50 text-sky-800" : step > i + 1 ? "border-line bg-white text-ink" : "border-dashed border-line-strong text-muted")}>
              <span className={cx("num flex size-6 shrink-0 items-center justify-center rounded-full text-xs", step > i + 1 ? "bg-sky text-white" : step === i + 1 ? "bg-ink text-white" : "bg-cloud")}>{step > i + 1 ? "✓" : i + 1}</span>
              {s}
            </li>
          ))}
        </ol>
      </PageHeader>

      <div className="gutter flex flex-col gap-6 py-6">
        {!statusOk ? (
          <Notice tone="lock" title={cycle.status === "PUBLISHED" ? "Berita Acara resmi sudah diterbitkan." : "Hasil suara warga belum dikunci."}>
            {cycle.status === "PUBLISHED" ? "Laporan sudah selesai diterbitkan sehingga dokumen anggaran akhir tidak bisa diganti lagi." : "Dokumen anggaran akhir baru bisa diunggah setelah hasil pemungutan suara warga dikunci."}
          </Notice>
        ) : (
          <RoleGate role={role} capability="v2.upload" what="Mengunggah dokumen anggaran akhir" isSandbox={isSandbox} cycleId={id} />
        )}
        {cycle.v2Hash && statusOk ? (
          <Notice tone="info" title={`Perbaikan anggaran ke-${cycle.v2Revision} sedang digunakan.`} action={<HashBadge hash={cycle.v2Hash} label="Segel Anggaran" />}>
            Mengunggah file baru akan membuat versi perbaikan berikutnya, menghitung ulang perbandingan, dan mengosongkan penjelasan lama agar disesuaikan kembali.
          </Notice>
        ) : null}

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          <div className="xl:col-span-8">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDrag(true);
              }}
              onDragLeave={() => setDrag(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDrag(false);
                const f = e.dataTransfer.files[0];
                if (f && allowed) void send(f);
              }}
              className={cx(
                "flex flex-col items-center justify-center gap-4 rounded-[var(--radius-card)] border-2 border-dashed px-5 py-8 text-center transition sm:px-6 sm:py-12",
                drag ? "border-sky bg-sky-50" : "border-line-strong bg-white",
                !allowed && "opacity-60",
              )}
            >
              <span className="flex size-14 items-center justify-center rounded-2xl bg-sky-50 text-sky-700">
                {loading ? <Loader2 className="size-7 animate-spin" /> : <UploadCloud className="size-7" />}
              </span>
              <div>
                <p className="text-lg font-bold">{file ? (
                    <span className="break-all">{file.name}</span>
                  ) : (
                    <>
                      <span className="lg:hidden">Pilih file tabel anggaran desa</span>
                      <span className="hidden lg:inline">Tarik file tabel anggaran desa ke kotak ini</span>
                    </>
                  )}</p>
                <p className="mt-1 text-sm text-muted">{file ? `${(file.size / 1024).toFixed(1)} KB · sedang diperiksa` : "Tekan tombol di bawah untuk memilih file Excel (.xlsx) atau CSV dari perangkat Anda (maksimal 2 MB)."}</p>
              </div>
              <div className="grid w-full gap-2 sm:flex sm:w-auto sm:flex-wrap sm:justify-center">
                <Button variant="dark" disabled={!allowed || loading} onClick={() => inputRef.current?.click()}>
                  <FileSpreadsheet className="size-4" /> Pilih file dari perangkat
                </Button>
                {caseSlug ? (
                  <>
                    <Button variant="outline" data-guide="contoh-anggaran" disabled={!allowed || loading} onClick={() => void loadSample(false)}>
                      <Wand2 className="size-4" /> Pakai contoh anggaran
                    </Button>
                    <Button variant="ghost" disabled={!allowed || loading} onClick={() => void loadSample(true)}>
                      <FileWarning className="size-4" /> Contoh file salah (latihan)
                    </Button>
                  </>
                ) : null}
              </div>
              <input
                ref={inputRef}
                type="file"
                accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void send(f);
                  e.target.value = "";
                }}
              />
              {error ? <p className="rounded-xl bg-scarlet-50 px-4 py-2 text-sm font-medium text-scarlet-700">{error}</p> : null}
              {caseSlug && statusOk ? (
                <button type="button" disabled={!!busy} onClick={() => void commitSample()} className="min-h-11 text-sm font-semibold text-sky-700 hover:underline disabled:opacity-50">
                  {busy === "sample" ? "Memproses…" : "Langsung pakai contoh anggaran desa tanpa memilih file"}
                </button>
              ) : null}
            </div>
          </div>
          <Card className="flex flex-col gap-4 p-6 xl:col-span-4">
            <p className="font-bold">Petunjuk pengisian tabel</p>
            <p className="text-sm text-muted">Judul kolom tidak harus persis sama: kata seperti “uraian kegiatan”, “nama kegiatan”, “anggaran”, atau “jumlah (Rp)” dikenali otomatis. Angka rupiah boleh memakai titik ribuan.</p>
            <div className="rounded-xl bg-cloud p-3 font-mono text-xs leading-relaxed text-ink-soft">
              kode_usulan,nama_kegiatan,bidang,
              <br />
              lokasi,pagu,jenis,sumber_dana
            </div>
            <div className="grid grid-cols-1 gap-2 min-[360px]:grid-cols-2 sm:flex sm:flex-wrap">
              <a href="/templates/v2-template.csv" download className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border border-line-strong px-3 py-1.5 text-xs font-semibold hover:border-ink/40">
                <Download className="size-3.5" /> Contoh CSV
              </a>
              <a href="/templates/v2-template.xlsx" download className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border border-line-strong px-3 py-1.5 text-xs font-semibold hover:border-ink/40">
                <Download className="size-3.5" /> Contoh Excel
              </a>
            </div>
            <p className="text-xs text-muted">Tanda rumus pada sel tabel dibersihkan otomatis agar file tetap aman saat dibuka di Excel.</p>
          </Card>
        </div>

        {preview ? (
          <>
            <Card className="p-5 sm:p-6">
              <div className="flex flex-col justify-between gap-3 md:flex-row md:items-end">
                <div>
                  <p className="text-lg font-bold">Pasangkan judul kolom</p>
                  <p className="text-sm text-muted">Sistem sudah menebak kolom dari tabel Anda secara otomatis. Ubah bila kurang tepat, lalu klik Terapkan.</p>
                </div>
                <Button variant="outline" size="sm" disabled={loading || !file} onClick={() => file && send(file, mapping)}>
                  Terapkan pilihan kolom
                </Button>
              </div>
              <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
                {FIELDS.map((f) => (
                  <Field key={f.key} label={`${f.label}${f.required ? " *" : ""}`} hint={preview.detectedMapping[f.key] ? "dikenali otomatis" : undefined}>
                    <select
                      value={mapping[f.key] ?? ""}
                      onChange={(e) => setMapping({ ...mapping, [f.key]: e.target.value || null })}
                      className={cx(inputClass, f.required && !mapping[f.key] && "ring-2 ring-scarlet/50")}
                    >
                      <option value="">(tidak dipakai)</option>
                      {preview.headers.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </Field>
                ))}
              </div>
            </Card>

            <Card className="overflow-hidden">
              <div data-guide="hasil-baca" className="flex flex-col justify-between gap-3 border-b border-line px-5 py-4 md:flex-row md:items-center">
                <div>
                  <p className="font-bold">
                    {preview.rowCount > preview.previewRows.length ? `Tampilan ${preview.previewRows.length} baris pertama` : `Tampilan ${preview.previewRows.length} baris anggaran`}
                  </p>
                  <p className="text-sm text-muted">
                    {preview.rowCount} baris terbaca · {preview.errors.length} perlu diperbaiki · {preview.warnings.length} catatan
                    {preview.skippedRows.length > 0 ? ` · ${preview.skippedRows.length} baris jumlah total dilewati otomatis` : ""}
                  </p>
                </div>
                {preview.errors.length === 0 ? (
                  <span className="inline-flex items-center gap-2 self-start rounded-2xl bg-ok-50 px-3 py-1.5 text-sm font-semibold text-ok">
                    <CheckCircle2 className="size-4" /> Siap disimpan
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-2 self-start rounded-2xl bg-scarlet-50 px-3 py-1.5 text-sm font-semibold text-scarlet-700">
                    <AlertTriangle className="size-4" /> Perbaiki baris bertanda merah terlebih dahulu
                  </span>
                )}
              </div>
              <ul className="divide-y divide-line lg:hidden">
                {preview.previewRows.map((r) => (
                  <li key={r.sourceRow} className={cx("px-5 py-4", errorRows.has(r.sourceRow) && "bg-scarlet-50/60")}>
                    <p className="num text-xs text-muted">Baris {r.sourceRow}</p>
                    <dl className="mt-1.5 grid gap-1.5 text-sm">
                      {mappedHeaders.map(({ field, header }) => {
                        const bad = errorCells.has(`${r.sourceRow}::${header}`);
                        const val = r.raw[header!] ?? "";
                        return (
                          <div key={field.key} className={cx("grid grid-cols-[7.5rem_minmax(0,1fr)] gap-3", bad && "-mx-2 rounded-lg px-2 py-1 font-semibold text-scarlet-700 ring-2 ring-scarlet/40")}>
                            <dt className={cx(!bad && "text-muted")}>{field.label.replace(/\s*\(.*\)/, "")}</dt>
                            <dd className={cx("break-words", field.key === "title" && "font-semibold", field.key === "budget" && "num")}>
                              {val === "" ? <span className="text-muted">kosong</span> : field.key === "budget" && /^\d+$/.test(val) ? formatRupiah(Number(val)) : val}
                            </dd>
                          </div>
                        );
                      })}
                    </dl>
                  </li>
                ))}
              </ul>
              <div className="hidden overflow-x-auto lg:block">
                <table className="w-full min-w-[900px] text-left text-sm">
                  <thead className="bg-cloud text-xs font-semibold tracking-wide text-muted uppercase">
                    <tr>
                      <th className="px-4 py-3">Baris</th>
                      {mappedHeaders.map(({ field, header }) => (
                        <th key={field.key} className="px-4 py-3">
                          {field.label}
                          <span className="block font-mono text-xs font-normal tracking-normal normal-case">{header}</span>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {preview.previewRows.map((r) => (
                      <tr key={r.sourceRow} className={cx(errorRows.has(r.sourceRow) && "bg-scarlet-50/60")}>
                        <td className="num px-4 py-3 font-mono text-xs text-muted">{r.sourceRow}</td>
                        {mappedHeaders.map(({ field, header }) => {
                          const bad = errorCells.has(`${r.sourceRow}::${header}`);
                          const val = r.raw[header!] ?? "";
                          return (
                            <td key={field.key} className={cx("px-4 py-3", bad && "font-semibold text-scarlet-700 ring-2 ring-scarlet/40 ring-inset", field.key === "budget" && "num")}>
                              {val === "" ? <span className="text-muted/50">kosong</span> : field.key === "budget" && /^\d+$/.test(val) ? formatRupiah(Number(val)) : val}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {preview.errors.length + preview.warnings.length > 0 ? (
                <div className="grid gap-4 border-t border-line p-5 md:grid-cols-2">
                  {preview.errors.length > 0 ? (
                    <div>
                      <p className="text-sm font-bold text-scarlet-700">Perlu diperbaiki ({preview.errors.length})</p>
                      <ul className="mt-2 flex flex-col gap-1.5 text-sm">
                        {preview.errors.slice(0, 12).map((e, i) => (
                          <li key={i} className="flex gap-2">
                            <span className="num shrink-0 pt-0.5 font-mono text-xs whitespace-nowrap text-muted">baris {e.row}</span> {e.message}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                  {preview.warnings.length > 0 ? (
                    <div>
                      <p className="text-sm font-bold text-warn">Catatan ({preview.warnings.length})</p>
                      <ul className="mt-2 flex flex-col gap-1.5 text-sm text-ink-soft">
                        {preview.warnings.slice(0, 12).map((w, i) => (
                          <li key={i} className="flex gap-2">
                            <span className="num shrink-0 pt-0.5 font-mono text-xs whitespace-nowrap text-muted">baris {w.row}</span> {w.message}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </Card>

            {preview.previewRows.length > 0 ? (
              <Card className="p-5">
                <p className="text-sm font-bold">Ringkasan dana per bidang kegiatan{preview.rowCount > preview.previewRows.length ? " (dari baris awal)" : ""}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {Object.entries(
                    preview.previewRows.reduce<Record<string, number>>((acc, it) => {
                      acc[it.category] = (acc[it.category] ?? 0) + it.finalBudget;
                      return acc;
                    }, {}),
                  ).map(([cat, total]) => (
                    <span key={cat} className="rounded-full bg-cloud px-3 py-1.5 text-xs font-semibold">
                      {CATEGORY_LABELS[cat as Category]} · <span className="num">{formatRupiah(total)}</span>
                    </span>
                  ))}
                </div>
              </Card>
            ) : null}

            <div className="flex flex-col items-start justify-between gap-4 rounded-[var(--radius-card)] bg-ink p-5 text-white sm:p-6 md:flex-row md:items-center">
              <div>
                <p className="text-lg font-bold">Simpan Anggaran Akhir &amp; Bandingkan</p>
                <p className="text-sm text-white/65">
                  Sistem akan memberi segel keaslian pada dokumen ini, menyimpannya sebagai versi ke-{cycle.v2Revision + 1}, lalu langsung membandingkannya dengan hasil suara warga.
                </p>
                <p className="mt-2 font-mono text-xs break-all text-sky-200">{preview.fileName}</p>
              </div>
              <Button variant="primary" size="lg" data-guide="simpan-anggaran" className="max-md:w-full" disabled={!allowed || preview.errors.length > 0 || preview.rowCount === 0 || !mapping.title || !mapping.budget || !!busy} onClick={() => void confirm()}>
                {busy === "import" ? <Loader2 className="size-4 animate-spin" /> : null} Simpan &amp; lihat perbandingan <ArrowRight className="size-4" />
              </Button>
            </div>
          </>
        ) : null}
      </div>

      {caseSlug && role === "PERANGKAT" && allowed ? (
        <UploadGuide key={guide.run} regionName={cycle.region.name} rowCount={preview?.rowCount ?? null} reading={loading} saving={busy === "import"} />
      ) : null}
    </>
  );
}
