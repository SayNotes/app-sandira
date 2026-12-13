import React from "react";
import {
  Document,
  Image,
  Page,
  StyleSheet,
  Text,
  View,
} from "@react-pdf/renderer";

const styles = StyleSheet.create({
  page: {
    padding: 28,
    fontFamily: "Helvetica",
    fontSize: 9,
    color: "#111827",
  },
  heading: {
    fontSize: 13,
    fontFamily: "Helvetica-Bold",
    marginBottom: 3,
  },
  subheading: {
    fontSize: 8.5,
    color: "#4B5563",
    marginBottom: 14,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  card: {
    width: "48.5%",
    borderWidth: 1,
    borderColor: "#CBD0D9",
    borderRadius: 6,
    padding: 10,
    marginBottom: 10,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  cardLeft: {
    flex: 1,
    paddingRight: 8,
  },
  badge: {
    fontSize: 7,
    fontFamily: "Helvetica-Bold",
    color: "#1D4ED8",
    marginBottom: 2,
  },
  regionText: {
    fontSize: 9.5,
    fontFamily: "Helvetica-Bold",
    marginBottom: 4,
  },
  tokenCode: {
    fontSize: 11,
    fontFamily: "Courier-Bold",
    backgroundColor: "#F3F4F6",
    paddingVertical: 3,
    paddingHorizontal: 5,
    marginBottom: 3,
  },
  hint: {
    fontSize: 7,
    color: "#5B6472",
  },
  qr: {
    width: 54,
    height: 54,
  },
});

export function VoterTokenCardsPdfDocument({
  regionName,
  year,
  loginUrl,
  qrDataUrl,
  tokens,
}: {
  regionName: string;
  year: number;
  loginUrl: string;
  qrDataUrl: string;
  tokens: ReadonlyArray<{ label: string; token: string }>;
}) {
  return (
    <Document title={`Kartu Suara Keluarga - ${regionName} ${year}`}>
      <Page size="A4" style={styles.page}>
        <Text style={styles.heading}>
          Kartu Suara Keluarga (Musyawarah Warga) — {regionName} ({year})
        </Text>
        <Text style={styles.subheading}>
          1 Kartu = 1 Keluarga (100 Poin Suara). Sandira tidak mencatat nama maupun NIK/Nomor KK Anda; mohon simpan kartu ini baik-baik.
        </Text>
        <View style={styles.grid}>
          {tokens.map((t) => (
            <View key={t.token} style={styles.card} wrap={false}>
              <View style={styles.cardLeft}>
                <Text style={styles.badge}>SANDIRA · WILAYAH {t.label}</Text>
                <Text style={styles.regionText}>
                  {regionName} · Tahun {year}
                </Text>
                <Text style={styles.tokenCode}>{t.token}</Text>
                <Text style={styles.hint}>Pindai QR atau buka: {loginUrl}</Text>
              </View>
              <Image src={qrDataUrl} style={styles.qr} />
            </View>
          ))}
        </View>
      </Page>
    </Document>
  );
}
