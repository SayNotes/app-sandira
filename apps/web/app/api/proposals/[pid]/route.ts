import { updateProposalSchema } from "@sandira/shared";
import { apiError, apiOk, assertSameOrigin } from "@/lib/api-response";
import { requireRole } from "@/lib/auth/guards";
import {
  modifyProposalInDraft,
  removeProposalInDraft,
} from "@/lib/services/cycle.service";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ pid: string }> },
) {
  try {
    assertSameOrigin(request);
    const session = await requireRole(["PERANGKAT", "ADMIN"]);
    const { pid } = await context.params;
    const body = updateProposalSchema.parse(await request.json());
    const updated = await modifyProposalInDraft(pid, body, session);
    return apiOk(updated);
  } catch (err) {
    return apiError(err);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ pid: string }> },
) {
  try {
    assertSameOrigin(request);
    const session = await requireRole(["PERANGKAT", "ADMIN"]);
    const { pid } = await context.params;
    const result = await removeProposalInDraft(pid, session);
    return apiOk(result);
  } catch (err) {
    return apiError(err);
  }
}
