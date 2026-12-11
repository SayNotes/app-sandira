import { createRegionSchema } from "@sandira/shared";
import { apiError, apiOk, assertSameOrigin } from "@/lib/api-response";
import { requireRole } from "@/lib/auth/guards";
import {
  createRegionRecord,
  listPublicRegionsWithCycles,
} from "@/lib/services/cycle.service";

export async function GET() {
  try {
    const data = await listPublicRegionsWithCycles();
    return apiOk(data);
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    await requireRole(["ADMIN"]);
    const body = createRegionSchema.parse(await request.json());
    const region = await createRegionRecord(body);
    return apiOk(region, 201);
  } catch (err) {
    return apiError(err);
  }
}
