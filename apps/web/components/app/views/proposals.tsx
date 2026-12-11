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

  return (
    <>
      <PageHeader
        kicker={<><span>Usulan Musrenbang</span><span className="rounded bg-cloud px-1.5 font-mono text-[10px] text-muted">F-04</span></>}
        title="Daftar usulan warga"
        actions={
          editable ? (
            <Button variant="primary" onClick={() => setEditing(newDraft())}>
              <Plus className="size-4" /> Tambah usulan
            </Button>
          ) : null
        }
      >
        <div className="mt-6 grid gap-4 md:grid-cols-[1fr_auto]">
          <div className="flex flex-col gap-3 sm:flex-row">
            <label className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cari kode, judul, lokasi, pengusul…" className={cx(inputClass, "pl-10")} />
            </label>
            <select value={category} onChange={(e) => setCategory(e.target.value as Category | "ALL")} className={cx(inputClass, "sm:w-60")} aria-label="Saring kategori">
              <option value="ALL">Semua kategori</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_LABELS[c]}
                </option>
              ))}
            </select>
          </div>
          <div className="min-w-[260px] rounded-xl border border-line bg-cloud px-4 py-2.5">
            <div className="flex items-baseline justify-between text-xs text-muted">
              <span>Total estimasi vs pagu indikatif</span>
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
          <Notice tone="lock" title="Usulan sudah dibekukan.">
            Voting dibuka sehingga daftar usulan tidak bisa diubah lagi. Ini menjaga agar warga memilih dari daftar yang sama.
          </Notice>
        ) : (
          <RoleGate role={role} capability="proposal.edit" what="Menambah atau mengubah usulan" isSandbox={isSandbox} cycleId={id} />
        )}

        {proposalsQ.isPending ? (
          <div className="h-72 animate-pulse rounded-2xl bg-line/40" />
        ) : list.length === 0 ? (
          <EmptyState icon={ClipboardList} title={proposals.length === 0 ? "Belum ada usulan" : "Tidak ada yang cocok"}>
            {proposals.length === 0 ? "Tambahkan usulan hasil Musrenbang. Minimal 2 usulan sebelum voting dibuka." : "Ubah kata kunci atau saringan kategori."}
          </EmptyState>
        ) : (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-left text-sm">
                <thead className="border-b border-line bg-cloud text-xs font-semibold tracking-wide text-muted uppercase">
                  <tr>
                    {showVotes ? <th className="px-5 py-3">Pkt</th> : null}
                    <th className="px-5 py-3">Kode</th>
                    <th className="px-5 py-3">Usulan</th>
                    <th className="px-5 py-3">Kategori</th>
                    <th className="px-5 py-3">Lokasi</th>
                    <th className="px-5 py-3 text-right">Estimasi biaya</th>
                    {showVotes ? <th className="px-5 py-3 text-right">Suara</th> : null}
                    {editable ? <th className="px-5 py-3 text-right">Aksi</th> : null}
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
                        {p.proposer ? <p className="mt-1 text-xs text-muted">Pengusul: {p.proposer}</p> : null}
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap">{CATEGORY_LABELS[p.category]}</td>
                      <td className="px-5 py-4 whitespace-nowrap">{p.locationTag}</td>
                      <td className="num px-5 py-4 text-right font-semibold whitespace-nowrap">{formatRupiah(p.estBudget)}</td>
                      {showVotes ? (
                        <td className="num px-5 py-4 text-right whitespace-nowrap">
                          <span className="font-bold">{formatNumber(p.qvTotalVotes)}</span>
                          <span className="block text-xs text-muted">{p.qvVoterCount} pemilih</span>
                        </td>
                      ) : null}
                      {editable ? (
                        <td className="px-5 py-4">
                          <div className="flex justify-end gap-1.5">
                            <button type="button" aria-label={`Ubah ${p.title}`} onClick={() => setEditing({ id: p.id, code: p.code, title: p.title, description: p.description ?? "", category: p.category, locationTag: p.locationTag, estBudget: p.estBudget, proposer: p.proposer ?? "" })} className="flex size-9 items-center justify-center rounded-full ring-1 ring-line hover:bg-white">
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
                              className="flex size-9 items-center justify-center rounded-full text-scarlet-700 ring-1 ring-line hover:bg-scarlet-50"
                            >
                              <Trash2 className="size-4" />
                            </button>
                          </div>
                        </td>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}
        {cycle.status === "DRAFT" && can("voting.open") ? (
          <Notice
            tone="info"
            title={`${proposals.length} usulan siap. Buka voting?`}
            action={
              <Button
                variant="sky"
                size="sm"
                disabled={!!busy || proposals.length < 2}
                onClick={() =>
                  run("open", async () => {
                    await apiSend("POST", `/api/cycles/${id}/open-voting`);
                    await refresh();
                  }, "Voting QV dibuka.")
                }
              >
                Buka voting
              </Button>
            }
          >
            Setelah dibuka, daftar dibekukan dan warga mulai memberi suara.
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
    <Drawer open={!!draft} onClose={onClose} title={isNew ? "Tambah usulan" : `Ubah ${form.code}`}>
      <form
        className="flex flex-col gap-5 p-6"
        onSubmit={(e) => {
          e.preventDefault();
          onSave({ ...form, locationTag: form.locationTag.trim().toUpperCase() || "SELURUH WILAYAH" });
        }}
      >
        <div className="grid gap-4 sm:grid-cols-[10rem_1fr]">
          <Field label="Kode">
            <input value={form.code} readOnly aria-describedby="kode-hint" className={cx(inputClass, "font-mono text-muted")} />
          </Field>
          <Field label="Judul usulan">
            <input required minLength={5} value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="Perbaikan Drainase RW 03" className={inputClass} />
          </Field>
        </div>
        <Field label="Deskripsi singkat" hint="Apa yang dibangun, untuk siapa, dan kenapa mendesak.">
          <textarea rows={3} value={form.description} onChange={(e) => set("description", e.target.value)} className={inputClass} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Kategori">
            <select value={form.category} onChange={(e) => set("category", e.target.value as Category)} className={inputClass}>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_LABELS[c]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Lokasi" hint="Contoh: RW 03, DUSUN II, atau kosongkan untuk seluruh wilayah.">
            <input value={form.locationTag} onChange={(e) => set("locationTag", e.target.value)} placeholder="RW 03" className={inputClass} />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Estimasi biaya (Rp)" hint={form.estBudget > 0 ? formatRupiah(form.estBudget) : "Angka saja, tanpa titik."}>
            <input
              required
              inputMode="numeric"
              value={form.estBudget || ""}
              onChange={(e) => set("estBudget", Number(e.target.value.replace(/\D/g, "")) || 0)}
              placeholder="180000000"
              className={cx(inputClass, "num")}
            />
          </Field>
          <Field label="Pengusul">
            <input value={form.proposer} onChange={(e) => set("proposer", e.target.value)} placeholder="Musyawarah RW 03" className={inputClass} />
          </Field>
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-line pt-5">
          <p className="flex items-center gap-2 text-xs text-muted">
            <Lock className="size-3.5" /> Terkunci otomatis saat voting dibuka.
          </p>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={onClose}>
              Batal
            </Button>
            <button type="submit" disabled={busy} className="inline-flex h-11 items-center gap-2 rounded-full bg-scarlet px-5 text-sm font-semibold text-white hover:bg-scarlet-600 disabled:opacity-50">
              Simpan usulan
            </button>
          </div>
        </div>
      </form>
    </Drawer>
  );
}
