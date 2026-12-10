"use client";

import { useMemo, useState } from "react";
import { ClipboardList, Lock, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { CATEGORIES, CATEGORY_LABELS, type Category } from "@sandira/shared/enums";
import { demo } from "@/lib/demo/store";
import { can, rankedProposals } from "@/lib/demo/logic";
import type { DemoProposal } from "@/lib/demo/types";
import { formatNumber, formatRupiah, formatRupiahShort } from "@/lib/format";
import { Button, Card, Field, inputClass, cx } from "@/components/ui";
import { useCycleCtx } from "../cycle-shell";
import { Drawer, EmptyState, Notice, PageHeader, RoleGate, useAction } from "../kit";

type Draft = Omit<DemoProposal, "baseVotes" | "baseVoters" | "qvTotalVotes" | "qvVoterCount">;

export function ProposalsView() {
  const { cycle, role } = useCycleCtx();
  const { busy, run } = useAction();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<Category | "ALL">("ALL");
  const [editing, setEditing] = useState<Draft | null>(null);

  const editable = cycle.status === "DRAFT" && can(role, "editProposals");
  const showVotes = cycle.status !== "DRAFT";
  const rankMap = useMemo(() => new Map(rankedProposals(cycle).map((p) => [p.id, p.rankOrder])), [cycle]);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return cycle.proposals
      .filter((p) => category === "ALL" || p.category === category)
      .filter((p) => !q || `${p.code} ${p.title} ${p.locationTag} ${p.proposer}`.toLowerCase().includes(q))
      .sort((a, b) => (showVotes ? (rankMap.get(a.id) ?? 0) - (rankMap.get(b.id) ?? 0) : a.code.localeCompare(b.code)));
  }, [cycle.proposals, category, query, showVotes, rankMap]);

  const total = cycle.proposals.reduce((s, p) => s + p.estBudget, 0);
  const ratio = Math.min(100, (total / cycle.region.ceilingBudget) * 100);

  const newDraft = (): Draft => {
    const max = cycle.proposals.reduce((m, p) => Math.max(m, Number(p.code.split("-").pop()) || 0), 0);
    const code = `USL-${cycle.year}-${String(max + 1).padStart(3, "0")}`;
    return { id: code.toLowerCase(), code, title: "", description: "", category: "INFRASTRUKTUR", locationTag: "", estBudget: 0, proposer: "" };
  };

  return (
    <>
      <PageHeader
        kicker={<><span>Usulan Musrenbang</span><span className="rounded bg-cloud px-1.5 font-mono text-[10px] text-muted">F-04</span></>}
        title="Daftar usulan warga"
        desc="Usulan hasil Musyawarah Perencanaan Pembangunan. Hanya bisa diubah selama DRAFT; setelah voting dibuka, daftar dibekukan."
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
          <RoleGate role={role} capability="editProposals" what="Menambah atau mengubah usulan" />
        )}

        {list.length === 0 ? (
          <EmptyState icon={ClipboardList} title={cycle.proposals.length === 0 ? "Belum ada usulan" : "Tidak ada yang cocok"}>
            {cycle.proposals.length === 0 ? "Tambahkan usulan hasil Musrenbang. Minimal 2 usulan sebelum voting dibuka." : "Ubah kata kunci atau saringan kategori."}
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
                      {showVotes ? <td className="num px-5 py-4 font-bold text-muted">#{rankMap.get(p.id)}</td> : null}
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
                            <button type="button" aria-label={`Ubah ${p.title}`} onClick={() => setEditing({ ...p })} className="flex size-9 items-center justify-center rounded-full ring-1 ring-line hover:bg-white">
                              <Pencil className="size-4" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Hapus ${p.title}`}
                              disabled={!!busy}
                              onClick={() => {
                                if (window.confirm(`Hapus usulan “${p.title}”?`)) void run("del", () => demo.deleteProposal(cycle.id, p.id), "Usulan dihapus.");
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
        {cycle.status === "DRAFT" && role === "ADMIN" ? (
          <Notice
            tone="info"
            title={`${cycle.proposals.length} usulan siap. Buka voting?`}
            action={
              <Button variant="sky" size="sm" disabled={!!busy || cycle.proposals.length < 2} onClick={() => run("open", () => demo.openVoting(cycle.id), "Voting QV dibuka.")}>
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
        isNew={!!editing && !cycle.proposals.some((p) => p.id === editing.id)}
        onClose={() => setEditing(null)}
        onSave={async (d) => {
          const ok = await run("save", () => demo.saveProposal(cycle.id, d), "Usulan disimpan.");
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
            <input value={form.code} readOnly className={cx(inputClass, "font-mono")} />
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
