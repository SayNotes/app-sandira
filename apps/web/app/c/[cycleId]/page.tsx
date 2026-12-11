import Link from "next/link";
import { CYCLE_STATUSES, CYCLE_STATUS_LABELS } from "@sandira/shared";
import { Check } from "lucide-react";
import { CycleStageActionsClient } from "@/components/cycle/CycleStageActionsClient";
import { HashBadge } from "@/components/layout/HashBadge";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { getCurrentSession } from "@/lib/auth/session";
import { formatDateTimeWib, formatRupiah } from "@/lib/format";
import { getCycleSummaryById } from "@/lib/services/cycle.service";

export const dynamic = "force-dynamic";

export default async function CycleOverviewPage({
  params,
}: {
  params: Promise<{ cycleId: string }>;
}) {
  const { cycleId } = await params;
  const [summary, session] = await Promise.all([
    getCycleSummaryById(cycleId),
    getCurrentSession(),
  ]);

  const currentIdx = CYCLE_STATUSES.indexOf(summary.status);
  const canAdmin =
    session.role === "ADMIN" || Boolean(session.sandboxSessionId);

  return (
    <div className="space-y-6">
      {/* Stepper 5 Tahap Siklus */}
      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[var(--text)]">
              Tahapan Siklus Anggaran
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Siklus bergerak satu arah dari penyusunan usulan hingga publikasi Berita Acara ber-QR.
            </p>
          </div>
          <CycleStageActionsClient
            cycleId={summary.id}
            status={summary.status}
            canAdmin={canAdmin}
          />
        </CardHeader>
        <CardBody>
          <ol className="grid gap-3 sm:grid-cols-5">
            {CYCLE_STATUSES.map((st, idx) => {
              const isPast = idx < currentIdx;
              const isCurrent = idx === currentIdx;
              return (
                <li
                  key={st}
                  className={`rounded-[8px] border p-3 ${
                    isCurrent
                      ? "border-[var(--brand)] bg-[var(--brand-soft)]"
                      : isPast
                        ? "border-[var(--matched-border)] bg-[var(--matched-bg)]/50"
                        : "border-[var(--border)] bg-[var(--surface)]"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`font-mono-num inline-flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold ${
                        isCurrent
                          ? "bg-[var(--brand)] text-white"
                          : isPast
                            ? "bg-[var(--matched)] text-white"
                            : "bg-[var(--surface-subtle)] text-[var(--text-muted)]"
                      }`}
                    >
                      {isPast ? <Check className="h-3 w-3" /> : idx + 1}
                    </span>
                    <span className="font-mono-num text-[11px] font-semibold text-[var(--text-muted)]">
                      {st}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs font-bold text-[var(--text)]">
                    {CYCLE_STATUS_LABELS[st]}
                  </p>
                </li>
              );
            })}
          </ol>
        </CardBody>
      </Card>

      {/* Kartu Metrik Utama */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardBody>
            <p className="text-xs font-medium text-[var(--text-muted)]">
              Pagu Indikatif Wilayah
            </p>
            <p className="font-mono-num mt-1.5 text-xl font-bold text-[var(--text)]">
              {formatRupiah(summary.region?.ceilingBudget ?? 0)}
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Kuota {summary.creditQuota} kredit suara / KK
            </p>
          </CardBody>
        </Card>

        <Card>
          <CardBody>
            <p className="text-xs font-medium text-[var(--text-muted)]">
              Usulan Musrenbang (V1)
            </p>
            <p className="font-mono-num mt-1.5 text-xl font-bold text-[var(--text)]">
              {summary.stats.proposalCount} usulan
            </p>
            <Link
              href={`/c/${summary.id}/usulan`}
              className="mt-1 inline-block text-xs font-semibold text-[var(--brand)] hover:underline"
            >
              Lihat daftar usulan
            </Link>
          </CardBody>
        </Card>

        <Card>
          <CardBody>
            <p className="text-xs font-medium text-[var(--text-muted)]">
              Partisipasi Quadratic Voting
            </p>
            <p className="font-mono-num mt-1.5 text-xl font-bold text-[var(--text)]">
              {summary.stats.ballotCount} surat suara
            </p>
            <Link
              href={`/c/${summary.id}/voting`}
              className="mt-1 inline-block text-xs font-semibold text-[var(--brand)] hover:underline"
            >
              {summary.status === "VOTING" ? "Buka Ruang QV" : "Lihat papan peringkat"}
            </Link>
          </CardBody>
        </Card>

        <Card>
          <CardBody>
            <p className="text-xs font-medium text-[var(--text-muted)]">
              Skor Kepatuhan Aspirasi
            </p>
            <p className="font-mono-num mt-1.5 text-xl font-bold text-[var(--brand)]">
              {summary.alignmentScore !== null
                ? `${summary.alignmentScore.toLocaleString("id-ID")}%`
                : "Belum disandingkan"}
            </p>
            <Link
              href={
                summary.v2Revision > 0
                  ? `/c/${summary.id}/diff`
                  : `/c/${summary.id}/v2/unggah`
              }
              className="mt-1 inline-block text-xs font-semibold text-[var(--brand)] hover:underline"
            >
              {summary.v2Revision > 0
                ? `Buka Policy Diff (Revisi #${summary.v2Revision})`
                : "Unggah draf APBDes V2"}
            </Link>
          </CardBody>
        </Card>
      </div>

      {/* Identitas Sidik Jari Hash & Jadwal */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <h3 className="text-sm font-bold text-[var(--text)]">
              Sidik Jari Kriptografis (SHA-256)
            </h3>
          </CardHeader>
          <CardBody className="space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium text-[var(--text-muted)]">
                Commit V1 (Hasil Voting Warga)
              </span>
              <HashBadge hash={summary.v1Hash} head={10} tail={8} />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium text-[var(--text-muted)]">
                Waktu Penguncian V1
              </span>
              <span className="font-mono-num text-[var(--text)]">
                {formatDateTimeWib(summary.v1LockedAt)}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
              <span className="font-medium text-[var(--text-muted)]">
                Commit V2 (Draf Akhir APBDes)
              </span>
              <HashBadge hash={summary.v2Hash} head={10} tail={8} />
            </div>
            <div className="pt-1">
              <Link
                href={`/c/${summary.id}/audit`}
                className="font-semibold text-[var(--brand)] hover:underline"
              >
                Periksa &amp; verifikasi keutuhan rantai hash audit
              </Link>
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader>
            <h3 className="text-sm font-bold text-[var(--text)]">
              Pintasan Tahap Pengawalan
            </h3>
          </CardHeader>
          <CardBody className="grid gap-2.5 sm:grid-cols-2">
            <Link
              href={`/c/${summary.id}/voting`}
              className="rounded-[8px] border border-[var(--border)] p-3 hover:border-[var(--brand)] hover:bg-[var(--brand-soft)]/40"
            >
              <p className="text-xs font-bold text-[var(--text)]">
                1. Ruang Quadratic Voting
              </p>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                Alokasi 100 kredit suara &amp; peringkat langsung
              </p>
            </Link>
            <Link
              href={`/c/${summary.id}/v1`}
              className="rounded-[8px] border border-[var(--border)] p-3 hover:border-[var(--brand)] hover:bg-[var(--brand-soft)]/40"
            >
              <p className="text-xs font-bold text-[var(--text)]">
                2. Snapshot Commit V1
              </p>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                Unduh JSON/CSV kanonis &amp; cek bukti suara
              </p>
            </Link>
            <Link
              href={`/c/${summary.id}/diff`}
              className="rounded-[8px] border border-[var(--border)] p-3 hover:border-[var(--brand)] hover:bg-[var(--brand-soft)]/40"
            >
              <p className="text-xs font-bold text-[var(--text)]">
                3. Policy Diff V1 vs V2
              </p>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                Bandingkan pagu, konfirmasi BPD, &amp; isi alasan
              </p>
            </Link>
            <Link
              href={`/c/${summary.id}/laporan`}
              className="rounded-[8px] border border-[var(--border)] p-3 hover:border-[var(--brand)] hover:bg-[var(--brand-soft)]/40"
            >
              <p className="text-xs font-bold text-[var(--text)]">
                4. Berita Acara PDF Ber-QR
              </p>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                Cetak dokumen resmi siap tanda tangan
              </p>
            </Link>
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
