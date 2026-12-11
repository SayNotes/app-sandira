import { receiptCheckSchema } from "@sandira/shared";
import { apiError, apiOk, assertSameOrigin } from "@/lib/api-response";
import { verifyReceiptInCommitV1 } from "@/lib/services/vote.service";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    assertSameOrigin(request);
    const { id } = await context.params;
    const body = receiptCheckSchema.parse(await request.json());
    const result = await verifyReceiptInCommitV1(id, body.receiptHash);
    return apiOk(result);
  } catch (err) {
    return apiError(err);
  }
}
