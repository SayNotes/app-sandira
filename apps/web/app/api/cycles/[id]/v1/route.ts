import { apiError, apiOk } from "@/lib/api-response";
import { getCommitV1SnapshotData } from "@/lib/services/vote.service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const data = await getCommitV1SnapshotData(id);
    return apiOk(data);
  } catch (err) {
    return apiError(err);
  }
}
