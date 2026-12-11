import { renderToBuffer } from "@react-pdf/renderer";
import QRCode from "qrcode";
import { generateTokensSchema } from "@sandira/shared";
import { VoterTokenCardsPdfDocument } from "@/components/report/VoterTokenCardsPdf";
import { apiError, apiOk, assertSameOrigin } from "@/lib/api-response";
import { requireRole } from "@/lib/auth/guards";
import { getAppBaseUrl } from "@/lib/env";
import {
  generateBatchVoterTokens,
  getCycleSummaryById,
} from "@/lib/services/cycle.service";

export const runtime = "nodejs";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    assertSameOrigin(request);
    const session = await requireRole(["ADMIN"]);
    const { id } = await context.params;
    const body = generateTokensSchema.parse(await request.json());

    const cycle = await getCycleSummaryById(id);
    const generated = await generateBatchVoterTokens(
      id,
      body.count,
      body.prefix,
      session,
    );

    const loginUrl = `${getAppBaseUrl(request)}/masuk?cycleId=${id}`;
    const qrDataUrl = await QRCode.toDataURL(loginUrl, {
      margin: 1,
      width: 160,
    });

    const pdfBuf = await renderToBuffer(
      VoterTokenCardsPdfDocument({
        regionName: cycle.region?.name ?? "Wilayah",
        year: cycle.year,
        loginUrl,
        qrDataUrl,
        tokens: generated.tokens,
      }),
    );

    const cardsPdfDataUrl = `data:application/pdf;base64,${Buffer.from(pdfBuf).toString("base64")}`;

    return apiOk(
      {
        ...generated,
        loginUrl,
        cardsPdfDataUrl,
      },
      201,
    );
  } catch (err) {
    return apiError(err);
  }
}
