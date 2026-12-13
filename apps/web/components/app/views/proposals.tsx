"use client";

import { useMemo, useState } from "react";
import { ClipboardList, Lock, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { CATEGORIES, CATEGORY_LABELS, type Category } from "@sandira/shared/enums";
import { apiSend } from "@/lib/api/client";
import { useProposals } from "@/lib/api/hooks";
import { formatNumber, formatRupiah, formatRupiahShort } from "@/lib/format";
import { Button, Card, Field, inputClass, cx } from "@/components/ui";
import { useCycleCtx } from "../cycle-shell";
import { Drawer, EmptyState, Notice, PageHeader, RoleGate, useAction } from "../kit";

interface Draft {
  id: string | null;
  code: string;
  title: string;
  description: string;
  category: Category;
  locationTag: string;
  estBudget: number;
  proposer: string;
}

export function ProposalsView() {
  const { id, cycle, role, can, isSandbox, refresh } = useCycleCtx();
  const proposalsQ = useProposals(id);
  const proposals = useMemo(() => proposalsQ.data ?? [], [proposalsQ.data]);
  const { busy, run } = useAction();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<Category | "ALL">("ALL");
  const [editing, setEditing] = useState<Draft | null>(null);

  const editable = cycle.status === "DRAFT" && can("proposal.edit");
  const showVotes = cycle.status !== "DRAFT";

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return proposals
      .filter((p) => category === "ALL" || p.category === category)
      .filter((p) => !q || `${p.code} ${p.title} ${p.locationTag} ${p.proposer}`.toLowerCase().includes(q))
      .sort((a, b) => (showVotes ? (a.rankOrder ?? 0) - (b.rankOrder ?? 0) : a.code.localeCompare(b.code)));
  }, [proposals, category, query, showVotes]);

  const total = proposals.reduce((s, p) => s + p.estBudget, 0);
  const ratio = Math.min(100, (total / cycle.region.ceilingBudget) * 100);

  const newDraft = (): Draft => ({ id: null, code: "otomatis", title: "", description: "", category: "INFRASTRUKTUR", locationTag: "", estBudget: 0, proposer: "" });

  const rowActions = (p: (typeof proposals)[number]) => (
    <>
      <button type="button" aria-label={`Ubah ${p.title}`} onClick={() => setEditing({ id: p.id, code: p.code, title: p.title, description: p.description ?? "", category: p.category, locationTag: p.locationTag, estBudget: p.estBudget, proposer: p.proposer ?? "" })} className="flex size-11 items-center justify-center rounded-full ring-1 ring-line hover:bg-white">
        <Pencil className="size-4" />
      </button>
      <button
        type="button"
        aria-label={`Hapus ${p.title}`}
        disabled={!!busy}
        onClick={() => {
          if (window.confirm(`Hapus usulan “${p.title}”?`)) void run("del", async () => {
              await apiSend("DELETE", `/api/proposals/${p.id}`);
              await refresh();
            }, "Usulan dihapus.");
        }}
        className="flex size-11 items-center justify-center rounded-full text-scarlet-700 ring-1 ring-line hover:bg-scarlet-50"
      >
        <Trash2 className="size-4" />
      </button>
    </>
  );

  return (
    <>
      <PageHeader
        kicker="Hasil Musyawarah Warga"
        title="Daftar usulan kegiatan warga"
        actions={
          editable ? (
            <Button variant="primary" onClick={() => setEditing(newDraft())}>
              <Plus className="size-4" /> Tambah usulan
            </Button>
          ) : null
        }
      >
        <div className="mt-6 grid gap-4 lg:grid-cols-[1fr_auto] lg:items-center">
          <div className="flex flex-col gap-3 sm:flex-row">
            <label className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cari kegiatan atau lokasi…" aria-label="Cari usulan berdasarkan nomor, nama kegiatan, lokasi, atau pengusul" className={cx(inputClass, "pl-10")} />
            </label>
            <select value={category} onChange={(e) => setCategory(e.target.value as Category | "ALL")} className={cx(inputClass, "sm:w-60")} aria-label="Pilih bidang kegiatan">
              <option value="ALL">Semua bidang kegiatan</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_LABELS[c]}
                </option>
              ))}
            </select>
          </div>
          <div className="rounded-xl border border-line bg-cloud px-4 py-2.5">
            <div className="flex items-baseline justify-between gap-4 text-xs text-muted">
              <span>Total perkiraan biaya dibanding dana desa</span>
              <span className="num font-semibold text-ink">{ratio.toFixed(0)}%</span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-line">
              <div className={cx("h-full rounded-full", ratio > 90 ? "bg-scarlet" : "bg-sky")} style={{ width: `${ratio}%` }} />
            </div>
            <p className="num mt-1 text-xs text-muted">
              {formatRupiahShort(total)} dari {formatRupiahShort(cycle.region.ceilingBudget)}
            </p>
          </div>
        </div>
      </PageHeader>

      <div className="gutter flex flex-col gap-4 py-6">
        {cycle.status !== "DRAFT" ? (
          <Notice tone="lock" title="Daftar usulan sudah dikunci.">
            Pemungutan suara sudah dimulai sehingga daftar usulan tidak bisa ditambah atau diubah lagi agar semua warga memilih dari daftar yang sama.
          </Notice>
        ) : (
          <RoleGate role={role} capability="proposal.edit" what="Menambah atau mengubah usulan" isSandbox={isSandbox} cycleId={id} />
        )}

        {proposalsQ.isPending ? (
          <div className="h-72 animate-pulse rounded-2xl bg-line/40" />
        ) : list.length === 0 ? (
          <EmptyState icon={ClipboardList} title={proposals.length === 0 ? "Belum ada usulan kegiatan" : "Tidak ada usulan yang cocok"}>
            {proposals.length === 0 ? "Tambahkan usulan kegiatan hasil musyawarah warga. Minimal 2 usulan sebelum pemungutan suara dimulai." : "Coba gunakan kata pencarian lain atau pilih semua bidang kegiatan."}
          </EmptyState>
        ) : (
          <>
          {/* HP & tablet: kartu ringkas, tanpa perlu menggeser tabel ke samping */}
          <ul className="grid gap-3 md:grid-cols-2 lg:hidden">
            {list.map((p) => (
              <li key={p.id}>
                <Card className="flex h-full flex-col gap-3 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted">
                        {showVotes ? <span className="num text-sm font-bold text-sky-700">#{p.rankOrder ?? "—"}</span> : null}
                        <span className="font-mono">{p.code}</span>
                      </p>
                      <p className="mt-0.5 text-base leading-snug font-semibold">{p.title}</p>
                    </div>
                    {editable ? <div className="flex shrink-0 gap-1.5">{rowActions(p)}</div> : null}
                  </div>
                  {p.description ? <p className="line-clamp-3 text-sm leading-relaxed text-muted">{p.description}</p> : null}
                  <p className="text-sm text-ink-soft">
                    {p.locationTag} · {CATEGORY_LABELS[p.category]}
                    {p.proposer ? <span className="block text-muted">Diusulkan oleh: {p.proposer}</span> : null}
                  </p>
                  <dl className="mt-auto grid grid-cols-2 gap-3 border-t border-line pt-3 text-sm">
                    <div>
                      <dt className="text-xs text-muted">Perkiraan biaya</dt>
                      <dd className="num font-bold">{formatRupiah(p.estBudget)}</dd>
                    </div>
                    {showVotes ? (
                      <div>
                        <dt className="text-xs text-muted">Suara</dt>
                        <dd className="num font-bold">
                          {formatNumber(p.qvTotalVotes)} <span className="font-normal text-muted">({p.qvVoterCount} keluarga)</span>
                        </dd>
                      </div>
                    ) : null}
                  </dl>
                </Card>
              </li>
            ))}
          </ul>
          <Card className="hidden overflow-hidden lg:block">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-line bg-cloud text-xs font-semibold tracking-wide text-muted uppercase">
                  <tr>
                    {showVotes ? <th className="px-5 py-3">Urutan</th> : null}
                    <th className="px-5 py-3">Nomor</th>
                    <th className="px-5 py-3">Kegiatan yang Diusulkan</th>
                    <th className="px-5 py-3">Bidang</th>
                    <th className="px-5 py-3">Lokasi</th>
                    <th className="px-5 py-3 text-right">Perkiraan Biaya</th>
                    {showVotes ? <th className="px-5 py-3 text-right">Suara</th> : null}
                    {editable ? <th className="px-5 py-3 text-right">Ubah</th> : null}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {list.map((p) => (
                    <tr key={p.id} className="align-top transition hover:bg-cloud/70">
                      {showVotes ? <td className="num px-5 py-4 font-bold text-muted">#{p.rankOrder ?? "—"}</td> : null}
                      <td className="px-5 py-4 font-mono text-xs whitespace-nowrap text-muted">{p.code}</td>
                      <td className="max-w-[440px] px-5 py-4">
                        <p className="font-semibold">{p.title}</p>
                        {p.description ? <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-muted">{p.description}</p> : null}
                        {p.proposer ? <p className="mt-1 text-xs text-muted">Diusulkan oleh: {p.proposer}</p> : null}
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap">{CATEGORY_LABELS[p.category]}</td>
                      <td className="px-5 py-4 whitespace-nowrap">{p.locationTag}</td>
                      <td className="num px-5 py-4 text-right font-semibold whitespace-nowrap">{formatRupiah(p.estBudget)}</td>
                      {showVotes ? (
                        <td className="num px-5 py-4 text-right whitespace-nowrap">
                          <span className="font-bold">{formatNumber(p.qvTotalVotes)}</span>
                          <span className="block text-xs text-muted">{p.qvVoterCount} keluarga</span>
                        </td>
                      ) : null}
                      {editable ? (
                        <td className="px-5 py-4">
                          <div className="flex justify-end gap-1.5">
                            {rowActions(p)}
                          </div>
                        </td>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
          </>
        )}
        {cycle.status === "DRAFT" && can("voting.open") ? (
          <Notice
            tone="info"
            title={`${proposals.length} usulan sudah tercatat. Mulai pemungutan suara sekarang?`}
            action={
              <Button
                variant="sky"
                size="sm"
                disabled={!!busy || proposals.length < 2}
                onClick={() =>
                  run("open", async () => {
                    await apiSend("POST", `/api/cycles/${id}/open-voting`);
                    await refresh();
                  }, "Pemungutan suara dibuka. Warga sudah bisa memilih.")
                }
              >
                Buka pemungutan suara
              </Button>
            }
          >
            Setelah dibuka, daftar usulan dikunci dan warga mulai membagikan poin suara.
          </Notice>
        ) : null}
      </div>

      <ProposalDrawer
        draft={editing}
        isNew={!!editing && editing.id === null}
        onClose={() => setEditing(null)}
        onSave={async (d) => {
          const body = {
            title: d.title.trim(),
            description: d.description.trim() || null,
            category: d.category,
            locationTag: d.locationTag,
            estBudget: d.estBudget,
            proposer: d.proposer.trim() || null,
          };
          const ok = await run(
            "save",
            async () => {
              if (d.id) await apiSend("PATCH", `/api/proposals/${d.id}`, body);
              else await apiSend("POST", `/api/cycles/${id}/proposals`, body);
              await refresh();
              return true;
            },
            "Usulan disimpan.",
          );
          if (ok) setEditing(null);
        }}
        busy={busy === "save"}
      />
    </>
  );
}

function ProposalDrawer({ draft, isNew, onClose, onSave, busy }: { draft: Draft | null; isNew: boolean; onClose: () => void; onSave: (d: Draft) => void; busy: boolean }) {
  const [form, setForm] = useState<Draft | null>(draft);
  const [prev, setPrev] = useState<Draft | null>(draft);
  if (draft !== prev) {
    setPrev(draft);
    setForm(draft);
  }
  if (!form) return null;
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setForm({ ...form, [k]: v });

  return (
    <Drawer open={!!draft} onClose={onClose} title={isNew ? "Tambah usulan kegiatan" : `Ubah usulan ${form.code}`}>
      <form
        className="flex flex-col gap-5 p-4 sm:p-6"
        onSubmit={(e) => {
          e.preventDefault();
          onSave({ ...form, locationTag: form.locationTag.trim().toUpperCase() || "SELURUH WILAYAH" });
        }}
      >
        <div className="grid gap-4 sm:grid-cols-[10rem_1fr]">
          <Field label="Nomor usulan">
            <input value={form.code} readOnly aria-describedby="kode-hint" className={cx(inputClass, "font-mono text-muted")} />
          </Field>
          <Field label="Nama kegiatan">
            <input required minLength={5} value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="Perbaikan Saluran Air RW 03" className={inputClass} />
          </Field>
        </div>
        <Field label="Penjelasan singkat" hint="Jelaskan apa yang perlu dibangun/diperbaiki, manfaatnya untuk warga, dan mengapa mendesak.">
          <textarea rows={3} value={form.description} onChange={(e) => set("description", e.target.value)} className={inputClass} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Bidang kegiatan">
            <select value={form.category} onChange={(e) => set("category", e.target.value as Category)} className={inputClass}>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_LABELS[c]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Lokasi kegiatan" hint="Contoh: RW 03, Dusun II, atau kosongkan bila untuk seluruh desa.">
            <input value={form.locationTag} onChange={(e) => set("locationTag", e.target.value)} placeholder="RW 03" className={inputClass} />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Perkiraan biaya (Rp)" hint={form.estBudget > 0 ? formatRupiah(form.estBudget) : "Ketik angkanya saja tanpa titik."}>
            <input
              required
              inputMode="numeric"
              value={form.estBudget || ""}
              onChange={(e) => set("estBudget", Number(e.target.value.replace(/\D/g, "")) || 0)}
              placeholder="180000000"
              className={cx(inputClass, "num")}
            />
          </Field>
          <Field label="Diusulkan oleh">
            <input value={form.proposer} onChange={(e) => set("proposer", e.target.value)} placeholder="Warga RW 03 / Ibu-ibu PKK" className={inputClass} />
          </Field>
        </div>
        <div className="flex flex-col gap-4 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-center gap-2 text-xs text-muted">
            <Lock className="size-3.5" /> Tidak bisa diubah lagi setelah pemungutan suara dibuka.
          </p>
          <div className="grid shrink-0 grid-cols-[auto_1fr] gap-2 sm:flex">
            <Button variant="ghost" onClick={onClose}>
              Batal
            </Button>
            <button type="submit" disabled={busy} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-scarlet px-5 text-sm font-semibold text-white hover:bg-scarlet-600 disabled:opacity-50">
              Simpan usulan
            </button>
          </div>
        </div>
      </form>
    </Drawer>
  );
}
