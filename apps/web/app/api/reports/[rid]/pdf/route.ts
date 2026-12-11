import { NextResponse } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";
import QRCode from "qrcode";
import { BeritaAcaraPdfDocument } from "@/components/report/BeritaAcaraPdf";
import { apiError } from "@/lib/api-response";
import { getAppBaseUrl } from "@/lib/env";
import { getReportRecord } from "@/lib/services/report.service";

export const runtime = "nodejs";

export async function GET(
  request: Request,
  context: { params: Promise<{ rid: string }> },
) {
  try {
    const { rid } = await context.params;
    const report = await getReportRecord(rid);

    const baseUrl = getAppBaseUrl(request);
    const shortH = report.reportHash.slice(0, 12);
    const verificationUrl = `${baseUrl}/verifikasi/laporan/${report.id}?h=${shortH}`;

    const qrDataUrl = await QRCode.toDataURL(verificationUrl, {
      margin: 1,
      width: 180,
      errorCorrectionLevel: "M",
    });

    const pdfBuf = await renderToBuffer(
      BeritaAcaraPdfDocument({
        reportId: report.id,
        reportHash: report.reportHash,
        chainHeadHash: report.chainHeadHash,
        generatedAt: report.generatedAt,
        payload: report.payload,
        qrDataUrl,
        verificationUrl,
      }),
    );

    return new NextResponse(Buffer.from(pdfBuf), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${report.reportNumber}.pdf"`,
        "Cache-Control": "public, max-age=3600, immutable",
      },
    });
  } catch (err) {
    return apiError(err);
  }
}
