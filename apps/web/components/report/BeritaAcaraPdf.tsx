import React from "react";
import {
  Document,
  Image,
  Page,
  StyleSheet,
  Text,
  View,
} from "@react-pdf/renderer";
import {
  DIFF_STATUS_LABELS,
  REASON_TAG_LABELS,
  type DiffRowViewDto,
  type DiffStatus,
  type StoredReportPayload,
} from "@sandira/shared";
import {
  formatDateTimeWib,
  formatPctDelta,
  formatRupiah,
  formatRupiahDelta,
  shortenHash,
} from "@/lib/format";
import { DEMO_DATA_LABEL, isDemoRegion } from "@/lib/demo";

const styles = StyleSheet.create({
  page: {
    paddingTop: 32,
    paddingHorizontal: 34,
    paddingBottom: 92,
    fontFamily: "Helvetica",
    fontSize: 9,
    color: "#111827",
    lineHeight: 1.4,
  },
  headerBox: {
    borderBottomWidth: 1.5,
    borderBottomColor: "#111827",
    paddingBottom: 10,
    marginBottom: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  brandBadge: {
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    color: "#1D4ED8",
    marginBottom: 3,
  },
  docTitle: {
    fontSize: 15,
    lineHeight: 1.2,
    fontFamily: "Helvetica-Bold",
    color: "#111827",
  },
  docSub: {
    fontSize: 9.5,
    color: "#374151",
    marginTop: 2,
  },
  metaRight: {
    alignItems: "flex-end",
  },
  metaMono: {
    fontFamily: "Courier-Bold",
    fontSize: 9,
    color: "#111827",
  },
  metaSmall: {
    fontSize: 8,
    color: "#4B5563",
    marginTop: 2,
  },
  demoTag: {
    fontFamily: "Helvetica-Bold",
    fontSize: 8.5,
    color: "#0B1F33",
    backgroundColor: "#EEF7FC",
    paddingVertical: 2,
    paddingHorizontal: 5,
    marginBottom: 4,
  },
  sectionTitle: {
    fontSize: 10.5,
    fontFamily: "Helvetica-Bold",
    color: "#111827",
    marginTop: 12,
    marginBottom: 6,
    paddingBottom: 3,
    borderBottomWidth: 0.75,
    borderBottomColor: "#D1D5DB",
  },
  hashGrid: {
    backgroundColor: "#F7F8FA",
    borderWidth: 0.75,
    borderColor: "#E3E6EB",
    borderRadius: 4,
    padding: 8,
    marginBottom: 8,
  },
  hashRow: {
    flexDirection: "row",
    marginBottom: 3,
  },
  hashLabel: {
    width: 115,
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    color: "#4B5563",
  },
  hashValue: {
    flex: 1,
    fontSize: 7.5,
    fontFamily: "Courier",
    color: "#111827",
  },
  kpiRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 8,
  },
  kpiBox: {
    flex: 1,
    borderWidth: 0.75,
    borderColor: "#E3E6EB",
    borderRadius: 4,
    padding: 7,
  },
  kpiLabel: {
    fontSize: 7.5,
    color: "#5B6472",
  },
  kpiValue: {
    fontSize: 13,
    lineHeight: 1.3,
    fontFamily: "Helvetica-Bold",
    marginTop: 2,
    color: "#111827",
  },
  kpiSub: {
    fontSize: 7.5,
    color: "#4B5563",
    marginTop: 1,
  },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#F3F4F6",
    borderTopWidth: 0.75,
    borderBottomWidth: 0.75,
    borderColor: "#D1D5DB",
    paddingVertical: 4,
    paddingHorizontal: 4,
    fontFamily: "Helvetica-Bold",
    fontSize: 7.5,
  },
  tableRow: {
    flexDirection: "row",
    borderBottomWidth: 0.5,
    borderBottomColor: "#E5E7EB",
    paddingVertical: 5,
    paddingHorizontal: 4,
  },
  colTitle: { width: "33%", paddingRight: 4 },
  colLoc: { width: "13%", paddingRight: 4 },
  colBudget: { width: "16%", textAlign: "right", fontFamily: "Courier", fontSize: 7.5, paddingRight: 4 },
  colDelta: { width: "13%", textAlign: "right", fontFamily: "Courier", fontSize: 7.5, paddingRight: 4 },
  colReason: { width: "25%", paddingLeft: 2 },
  reasonMissing: {
    color: "#DC2626",
    fontFamily: "Helvetica-Bold",
    fontSize: 7.5,
  },
  signRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 22,
    paddingTop: 8,
  },
  signBox: {
    width: "30%",
    alignItems: "center",
  },
  signRole: {
    fontSize: 8.5,
    fontFamily: "Helvetica-Bold",
    marginBottom: 42,
  },
  signLine: {
    width: "100%",
    borderBottomWidth: 0.75,
    borderBottomColor: "#6B7280",
    marginBottom: 3,
  },
  signHint: {
    fontSize: 7.5,
    color: "#6B7280",
  },
  footer: {
    position: "absolute",
    left: 34,
    right: 34,
    bottom: 20,
    borderTopWidth: 0.75,
    borderTopColor: "#E3E6EB",
    paddingTop: 6,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  footerLeft: {
    flex: 1,
    paddingRight: 12,
  },
  footerText: {
    fontSize: 7.5,
    color: "#4B5563",
  },
  footerMono: {
    fontSize: 7,
    fontFamily: "Courier",
    color: "#111827",
    marginTop: 1,
  },
  // react-pdf mengalikan lineHeight dengan fontSize lagi setiap kali halaman ditata ulang. Pada teks dengan `render`
  // nilainya membengkak sampai seluruh kaki halaman (termasuk QR) terdorong keluar kertas; nol tetap nol.
  footerPageInfo: {
    lineHeight: 0,
  },
  qrImage: {
    width: 62,
    height: 62,
  },
});

const STATUS_DISPLAY_ORDER: readonly DiffStatus[] = [
  "DROPPED",
  "INJECTED",
  "MODIFIED",
  "MATCHED",
  "OUT_OF_SCOPE",
];

export function BeritaAcaraPdfDocument({
  reportId,
  reportHash,
  chainHeadHash,
  generatedAt,
  payload,
  qrDataUrl,
  verificationUrl,
}: {
  reportId: string;
  reportHash: string;
  chainHeadHash: string;
  generatedAt: string;
  payload: StoredReportPayload;
  qrDataUrl: string;
  verificationUrl: string;
}) {
  const { diffSummary } = payload;
  const isDemo = isDemoRegion(payload.regionName, payload.district);

  return (
    <Document
      title={`Berita Acara Kesesuaian Anggaran - ${payload.regionName} ${payload.year}`}
      author="Sandira (Sanding & Suara)"
    >
      <Page size="A4" style={styles.page}>
        {/* Kop Laporan */}
        <View style={styles.headerBox}>
          <View>
            <Text style={styles.brandBadge}>SANDIRA · SANDING & SUARA</Text>
            <Text style={styles.docTitle}>Berita Acara Kesesuaian Anggaran Desa</Text>
            <Text style={styles.docSub}>
              {payload.regionName}
              {payload.district ? ` · ${payload.district}` : ""}
              {payload.regency ? ` · ${payload.regency}` : ""} — Tahun Anggaran {payload.year}
            </Text>
          </View>
          <View style={styles.metaRight}>
            {isDemo ? <Text style={styles.demoTag}>{DEMO_DATA_LABEL}</Text> : null}
            <Text style={styles.metaMono}>{payload.reportNumber}</Text>
            <Text style={styles.metaSmall}>Diterbitkan: {formatDateTimeWib(generatedAt)}</Text>
            <Text style={styles.metaSmall}>Nomor Cek: {reportId.slice(0, 8)}</Text>
          </View>
        </View>

        {/* Identitas Data & Kode Segel */}
        <View style={styles.hashGrid}>
          <View style={styles.hashRow}>
            <Text style={styles.hashLabel}>Segel Hasil Suara Warga</Text>
            <Text style={styles.hashValue}>{payload.v1Hash}</Text>
          </View>
          <View style={styles.hashRow}>
            <Text style={styles.hashLabel}>Segel Anggaran Akhir</Text>
            <Text style={styles.hashValue}>
              {payload.v2Hash} (Versi ke-{payload.v2Revision})
            </Text>
          </View>
          <View style={styles.hashRow}>
            <Text style={styles.hashLabel}>Segel Catatan Terakhir</Text>
            <Text style={styles.hashValue}>{chainHeadHash}</Text>
          </View>
          <View style={styles.hashRow}>
            <Text style={styles.hashLabel}>Waktu Kunci & Pemilih</Text>
            <Text style={styles.hashValue}>
              {formatDateTimeWib(payload.v1LockedAt)} · {payload.ballotCount} keluarga pemilih
            </Text>
          </View>
        </View>

        {/* Ringkasan Eksekutif */}
        <Text style={styles.sectionTitle}>1. Ringkasan Kesesuaian Anggaran dengan Usulan Warga</Text>
        <View style={styles.kpiRow}>
          <View style={styles.kpiBox}>
            <Text style={styles.kpiLabel}>Kesesuaian dengan Usulan Warga</Text>
            <Text style={styles.kpiValue}>
              {diffSummary.alignmentScore.toLocaleString("id-ID")}%
            </Text>
            <Text style={styles.kpiSub}>
              Berbobot suara. {diffSummary.topRealized} dari {diffSummary.topCount} usulan utama warga masuk anggaran
            </Text>
          </View>
          <View style={styles.kpiBox}>
            <Text style={styles.kpiLabel}>Kegiatan Tambahan Baru</Text>
            <Text style={styles.kpiValue}>{formatRupiah(diffSummary.injectedTotal)}</Text>
            <Text style={styles.kpiSub}>
              {diffSummary.counts.INJECTED} kegiatan baru di luar daftar usulan warga
            </Text>
          </View>
          <View style={styles.kpiBox}>
            <Text style={styles.kpiLabel}>Ringkasan Keputusan Anggaran</Text>
            <Text style={styles.kpiSub}>
              Disetujui: {diffSummary.counts.MATCHED} · Berubah Biaya: {diffSummary.counts.MODIFIED}
            </Text>
            <Text style={styles.kpiSub}>
              Dicoret: {diffSummary.counts.DROPPED} · Kegiatan Baru: {diffSummary.counts.INJECTED} · Rutin: {diffSummary.counts.OUT_OF_SCOPE}
            </Text>
            <Text style={styles.kpiSub}>
              Belum Ada Penjelasan: {diffSummary.missingReason}
            </Text>
          </View>
        </View>

        {/* Tabel per Status */}
        <Text style={styles.sectionTitle}>2. Rincian Perbandingan Usulan Warga dan Anggaran Akhir</Text>
        {STATUS_DISPLAY_ORDER.map((status) => {
          const groupRows: DiffRowViewDto[] = payload.rows.filter((r) => r.status === status);
          if (groupRows.length === 0) return null;

          return (
            <View key={status} style={{ marginBottom: 10 }}>
              <Text
                style={{
                  fontSize: 9,
                  fontFamily: "Helvetica-Bold",
                  marginBottom: 3,
                  color: "#1F2937",
                }}
              >
                Keputusan: {DIFF_STATUS_LABELS[status]} ({groupRows.length} kegiatan)
              </Text>
              <View style={styles.tableHeader}>
                <Text style={styles.colTitle}>Usulan Warga / Kegiatan Anggaran</Text>
                <Text style={styles.colLoc}>Lokasi</Text>
                <Text style={styles.colBudget}>Perkiraan / Disetujui</Text>
                <Text style={styles.colDelta}>Selisih</Text>
                <Text style={styles.colReason}>Penjelasan Resmi</Text>
              </View>
              {groupRows.map((row) => {
                const needsReason =
                  status === "DROPPED" || status === "MODIFIED" || status === "INJECTED";
                return (
                  <View key={row.id} style={styles.tableRow} wrap={false}>
                    <View style={styles.colTitle}>
                      {row.v1 ? (
                        <Text>
                          #{row.v1.rank} [{row.v1.code}] {row.v1.title}
                        </Text>
                      ) : null}
                      {row.v2 ? (
                        <Text style={{ color: row.v1 ? "#4B5563" : "#111827" }}>
                          {row.v1 ? `-> Anggaran: ${row.v2.title}` : row.v2.title}
                        </Text>
                      ) : null}
                    </View>
                    <Text style={styles.colLoc}>
                      {row.v1?.location ?? row.v2?.location ?? "—"}
                    </Text>
                    <View style={styles.colBudget}>
                      {row.v1 ? <Text>Usulan: {formatRupiah(row.v1.budget)}</Text> : null}
                      {row.v2 ? <Text>Disetujui: {formatRupiah(row.v2.budget)}</Text> : null}
                    </View>
                    <View style={styles.colDelta}>
                      <Text>{formatRupiahDelta(row.delta)}</Text>
                      <Text>{formatPctDelta(row.deltaPct)}</Text>
                    </View>
                    <View style={styles.colReason}>
                      {row.reason ? (
                        <>
                          <Text style={{ fontFamily: "Helvetica-Bold", fontSize: 7.5 }}>
                            {REASON_TAG_LABELS[row.reason.tag]} (ke-{row.reason.version})
                          </Text>
                          <Text style={{ fontSize: 7.5 }}>{row.reason.note}</Text>
                          {row.reason.link ? (
                            <Text style={{ fontSize: 6.5, color: "#1D4ED8" }}>
                              {row.reason.link}
                            </Text>
                          ) : null}
                        </>
                      ) : needsReason ? (
                        <Text style={styles.reasonMissing}>Belum Ada Penjelasan</Text>
                      ) : (
                        <Text style={{ fontSize: 7.5, color: "#6B7280" }}>Sesuai usulan / rutin</Text>
                      )}
                    </View>
                  </View>
                );
              })}
            </View>
          );
        })}

        {/* Pertanyaan Warga yang Masih OPEN */}
        <Text style={styles.sectionTitle}>
          3. Pertanyaan Warga yang Menunggu Jawaban ({payload.openClarifications.length})
        </Text>
        {payload.openClarifications.length === 0 ? (
          <Text style={{ fontSize: 8.5, color: "#4B5563", marginBottom: 8 }}>
            Seluruh pertanyaan warga sudah dijawab saat Berita Acara ini diterbitkan.
          </Text>
        ) : (
          payload.openClarifications.map((cl, idx) => (
            <View key={cl.id} style={{ marginBottom: 4 }} wrap={false}>
              <Text style={{ fontFamily: "Helvetica-Bold", fontSize: 8 }}>
                {idx + 1}. {cl.diffTitle} ({formatDateTimeWib(cl.createdAt)})
              </Text>
              <Text style={{ fontSize: 8, color: "#374151" }}>Pertanyaan: {cl.question}</Text>
            </View>
          ))
        )}

        {/* Kolom Tanda Tangan */}
        <View style={styles.signRow} wrap={false}>
          <View style={styles.signBox}>
            <Text style={styles.signRole}>
              {payload.regionType === "KELURAHAN" ? "Lurah" : "Kepala Desa"}
            </Text>
            <View style={styles.signLine} />
            <Text style={styles.signHint}>Nama terang & stempel</Text>
          </View>
          <View style={styles.signBox}>
            <Text style={styles.signRole}>
              {payload.regionType === "KELURAHAN" ? "Ketua LPMK / Pengawas" : "Ketua BPD"}
            </Text>
            <View style={styles.signLine} />
            <Text style={styles.signHint}>Nama terang & tanda tangan</Text>
          </View>
          <View style={styles.signBox}>
            <Text style={styles.signRole}>Perwakilan Warga</Text>
            <View style={styles.signLine} />
            <Text style={styles.signHint}>Saksi musyawarah desa</Text>
          </View>
        </View>

        {/* Kaki Halaman Tetap dengan QR Verifikasi */}
        <View style={styles.footer} fixed>
          <View style={styles.footerLeft}>
            <Text style={styles.footerText}>
              Pindai kode QR menggunakan kamera HP untuk mengecek keaslian cetakan Berita Acara ini secara langsung.
            </Text>
            <Text style={styles.footerMono}>{verificationUrl}</Text>
            <Text
              style={[styles.footerMono, styles.footerPageInfo]}
              render={({ pageNumber, totalPages }) =>
                `Kode Segel Laporan: ${shortenHash(reportHash, 12, 8)} · Halaman ${pageNumber} dari ${totalPages}${isDemo ? ` · ${DEMO_DATA_LABEL}` : ""}`
              }
            />
          </View>
          <Image src={qrDataUrl} style={styles.qrImage} />
        </View>
      </Page>
    </Document>
  );
}
