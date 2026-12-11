"use client";

import { useEffect, useMemo, useState } from "react";
import { Download, FlaskConical, Link2, RotateCcw, ShieldAlert, ShieldCheck } from "lucide-react";
import { GENESIS_HASH } from "@sandira/shared/constants";
import { ROLE_LABELS, type AuditAction } from "@sandira/shared/enums";
import { apiDownload } from "@/lib/api/client";
import { useAudit, useAuditVerify } from "@/lib/api/hooks";
import { forgeOneEntry, verifyChain, type ChainVerification } from "@/lib/chain";
import { AUDIT_LABELS } from "@/lib/labels";
import { formatDateTime, shortHash } from "@/lib/format";
import { Button, Card, inputClass, cx } from "@/components/ui";
import { useCycleCtx } from "../cycle-shell";
import { HashBadge, PageHeader, useAction } from "../kit";

const GROUPS: Array<{ key: string; label: string; actions: AuditAction[] | null }> = [
  { key: "all", label: "Semua peristiwa", actions: null },
  { key: "siklus", label: "Siklus & voting", actions: ["CYCLE_CREATED", "VOTING_OPENED", "BALLOT_SUBMITTED", "CYCLE_PUBLISHED"] },
  { key: "commit", label: "Commit V1 & V2", actions: ["V1_LOCKED", "V2_IMPORTED", "DIFF_COMPUTED"] },
  { key: "auditor", label: "Keputusan auditor", actions: ["MATCH_CONFIRMED", "MATCH_REJECTED", "MATCH_MANUAL"] },
  { key: "alasan", label: "Alasan & klarifikasi", actions: ["REASON_SET", "CLARIFICATION_ASKED", "CLARIFICATION_ANSWERED"] },
  { key: "laporan", label: "Berita Acara", actions: ["REPORT_GENERATED", "CYCLE_PUBLISHED"] },
];

const ACTION_DOT: Partial<Record<AuditAction, string>> = {
  V1_LOCKED: "bg-sky",
  V2_IMPORTED: "bg-ink",
  DIFF_COMPUTED: "bg-ink",
  MATCH_CONFIRMED: "bg-ok",
  MATCH_REJECTED: "bg-warn",
  MATCH_MANUAL: "bg-warn",
  REASON_SET: "bg-inject",
  REPORT_GENERATED: "bg-scarlet",
  CYCLE_PUBLISHED: "bg-scarlet",
};

export function AuditView() {
  const { id } = useCycleCtx();
  const { run } = useAction();
  const auditQ = useAudit(id);
  const serverCheck = useAuditVerify(id);
  const [tampered, setTampered] = useState(false);
  const audit = useMemo(() => {
    const items = auditQ.data ?? [];
    return tampered ? forgeOneEntry(items) : items;
  }, [auditQ.data, tampered]);
  const [result, setResult] = useState<ChainVerification | null>(null);
  const [checking, setChecking] = useState(false);
  const [group, setGroup] = useState("all");
  const [query, setQuery] = useState("");

  async function check() {
    setChecking(true);
    const [res] = await Promise.all([verifyChain(audit), new Promise((r) => setTimeout(r, 450)), serverCheck.refetch()]);
    setResult(res);
    setChecking(false);
  }

  useEffect(() => {
    let alive = true;
    void verifyChain(audit).then((r) => alive && setResult(r));
    return () => {
      alive = false;
    };
  }, [audit]);

  const entries = useMemo(() => {
    const allowed = GROUPS.find((g) => g.key === group)?.actions ?? null;
    const q = query.trim().toLowerCase();
    return [...audit]
      .reverse()
      .filter((e) => !allowed || allowed.includes(e.action))
      .filter((e) => !q || `${e.seq} ${e.action} ${AUDIT_LABELS[e.action]} ${e.entityId} ${e.hash}`.toLowerCase().includes(q));
  }, [audit, group, query]);

  const brokenSeq = result && !result.valid ? result.brokenAtSeq : null;

  const exportJson = () => apiDownload(`/api/cycles/${id}/audit`, `jejak-audit-${id.slice(0, 8)}.json`);

  return (
    <>
      <PageHeader
        kicker={<><span>Jejak audit</span><span className="rounded bg-cloud px-1.5 font-mono text-[10px] text-muted">F-17</span></>}
        title="Setiap perubahan tercatat dan saling mengunci"
        actions={
          <Button variant="outline" size="sm" onClick={() => void run("export", exportJson)}>
            <Download className="size-4" /> Unduh rantai (JSON)
          </Button>
        }
      />

      <div className="gutter grid grid-cols-1 gap-6 py-6 xl:grid-cols-12">
        <div className="flex flex-col gap-4 xl:sticky xl:top-[150px] xl:col-span-4 xl:self-start">
          <Card className={cx("overflow-hidden border-0 p-6 text-white", result && !result.valid ? "bg-scarlet-700" : "bg-ink")}>
            <div className="flex items-center gap-3">
              <span className={cx("flex size-11 items-center justify-center rounded-xl", result && !result.valid ? "bg-white/15" : "bg-sky")}>
                {result && !result.valid ? <ShieldAlert className="size-6" /> : <ShieldCheck className="size-6" />}
              </span>
              <div>
                <p className="text-lg font-bold">{!result ? "Memeriksa rantai…" : result.valid ? "Rantai utuh" : `Rantai putus di entri #${result.brokenAtSeq}`}</p>
                <p className="text-sm text-white/70">{audit.length} entri · dihitung ulang di browser Anda</p>
              </div>
            </div>
            {result && !result.valid ? <p className="mt-4 rounded-xl bg-white/10 p-3 text-sm leading-relaxed">{result.reason}</p> : null}
            <dl className="mt-5 flex flex-col gap-3 text-sm">
              <div>
                <dt className="text-xs text-white/55">Hash genesis</dt>
                <dd className="font-mono text-xs break-all text-white/80">{shortHash(GENESIS_HASH, 16, 8)}</dd>
              </div>
              <div>
                <dt className="text-xs text-white/55">Hash kepala rantai</dt>
                <dd className="mt-1">
                  <HashBadge hash={audit[audit.length - 1]?.hash} tone="dark" />
                </dd>
              </div>
              <div>
                <dt className="text-xs text-white/55">Verifikasi server (PostgreSQL)</dt>
                <dd className="mt-1 text-sm font-semibold">
                  {serverCheck.data ? `${serverCheck.data.statusLabel} · ${serverCheck.data.chain.entryCount} entri${serverCheck.data.v1Verification ? (serverCheck.data.v1Verification.valid ? " · hash V1 cocok" : " · hash V1 tidak cocok") : ""}` : "memeriksa…"}
                </dd>
              </div>
            </dl>
            <Button variant={result && !result.valid ? "light" : "sky"} size="sm" className="mt-5 w-full" disabled={checking} onClick={check}>
              {checking ? "Menghitung ulang…" : "Verifikasi ulang seluruh rantai"}
            </Button>
          </Card>

          <Card className="p-6">
            <p className="flex items-center gap-2 font-bold">
              <FlaskConical className="size-4 text-scarlet" /> Uji manipulasi data
            </p>
            <p className="mt-1 text-sm leading-relaxed text-muted">
              Simulasikan orang dalam yang diam-diam menambah 40 surat suara pada entri Commit V1, lalu lihat rantai mendeteksinya. Perubahan hanya terjadi pada salinan di browser Anda.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {!tampered ? (
                <Button variant="primary" size="sm" disabled={audit.length < 3} onClick={() => setTampered(true)}>
                  Ubah satu entri
                </Button>
              ) : (
                <Button variant="dark" size="sm" onClick={() => setTampered(false)}>
                  <RotateCcw className="size-4" /> Pulihkan data asli
                </Button>
              )}
            </div>
            <p className="mt-3 text-xs text-muted">Di server, tabel audit bersifat append-only: trigger PostgreSQL menolak UPDATE dan DELETE.</p>
          </Card>
        </div>

        <div className="flex flex-col gap-4 xl:col-span-8">
          <div className="flex flex-col gap-3 sm:flex-row">
            <select value={group} onChange={(e) => setGroup(e.target.value)} className={cx(inputClass, "sm:w-64")} aria-label="Saring jenis peristiwa">
              {GROUPS.map((g) => (
                <option key={g.key} value={g.key}>
                  {g.label}
                </option>
              ))}
            </select>
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cari nomor entri, aksi, atau potongan hash…" className={inputClass} />
          </div>

          <ol className="relative flex flex-col">
            {entries.map((e, i) => {
              const broken = brokenSeq !== null && e.seq >= brokenSeq;
              const origin = brokenSeq === e.seq;
              return (
                <li key={e.seq} className="relative flex gap-4 pb-4">
                  <div className="flex w-10 shrink-0 flex-col items-center">
                    <span
                      className={cx(
                        "num z-10 flex size-10 items-center justify-center rounded-full font-mono text-xs font-bold ring-4 ring-cloud",
                        origin ? "bg-scarlet text-white" : broken ? "bg-scarlet-50 text-scarlet-700" : "bg-white text-ink shadow-soft",
                      )}
                    >
                      {e.seq}
                    </span>
                    {i < entries.length - 1 ? <span className={cx("-mb-4 w-0.5 flex-1", broken ? "bg-scarlet/40" : "bg-line-strong")} /> : null}
                  </div>
                  <Card className={cx("min-w-0 flex-1 p-4 md:p-5", origin && "border-scarlet ring-4 ring-scarlet/10")}>
                    <div className="flex flex-col justify-between gap-2 md:flex-row md:items-start">
                      <div className="min-w-0">
                        <p className="flex items-center gap-2 font-semibold">
                          <span className={cx("size-2 rounded-full", ACTION_DOT[e.action] ?? "bg-line-strong")} />
                          {AUDIT_LABELS[e.action]}
                        </p>
                        <p className="mt-0.5 text-xs text-muted">
                          {ROLE_LABELS[e.actorRole]} · {formatDateTime(e.createdAt)} · <span className="font-mono">{e.action}</span>
                        </p>
                      </div>
                      {origin ? <span className="self-start rounded-full bg-scarlet px-2.5 py-1 text-[11px] font-bold text-white">isi diubah</span> : broken ? <span className="self-start rounded-full bg-scarlet-50 px-2.5 py-1 text-[11px] font-semibold text-scarlet-700">tidak terverifikasi</span> : null}
                    </div>
                    <div className="mt-3 grid gap-2 text-xs md:grid-cols-2">
                      <div className="flex min-w-0 items-center gap-2 rounded-lg bg-cloud px-2.5 py-1.5">
                        <Link2 className="size-3.5 shrink-0 text-muted" />
                        <span className="text-muted">prev</span>
                        <span className="truncate font-mono">{shortHash(e.prevHash, 12, 6)}</span>
                      </div>
                      <div className={cx("flex min-w-0 items-center gap-2 rounded-lg px-2.5 py-1.5", broken ? "bg-scarlet-50 text-scarlet-700" : "bg-sky-50 text-sky-800")}>
                        <span className="opacity-70">hash</span>
                        <span className="truncate font-mono">{shortHash(e.hash, 12, 6)}</span>
                      </div>
                    </div>
                    <details className="mt-3 text-xs">
                      <summary className="cursor-pointer font-semibold text-muted hover:text-ink">
                        Isi entri · {e.entityType} <span className="font-mono">{e.entityId.length > 28 ? shortHash(e.entityId, 10, 6) : e.entityId}</span>
                      </summary>
                      <pre className="mt-2 overflow-x-auto rounded-xl bg-ink p-3 font-mono text-[11px] leading-relaxed text-sky-100">{JSON.stringify(e.payload, null, 2)}</pre>
                    </details>
                  </Card>
                </li>
              );
            })}
          </ol>
          {entries.length === 0 ? <p className="py-10 text-center text-sm text-muted">Tidak ada entri yang cocok.</p> : null}
        </div>
      </div>
    </>
  );
}
