import { createProposalSchema, type Category } from "@sandira/shared";
import { apiError, apiOk, assertSameOrigin } from "@/lib/api-response";
import { requireRole } from "@/lib/auth/guards";
import {
  addProposalToCycle,
  listCycleProposals,
} from "@/lib/services/cycle.service";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const { searchParams } = new URL(request.url);
    const category = (searchParams.get("category") || undefined) as
      | Category
      | undefined;
    const location = searchParams.get("location") || undefined;
    const sort =
      searchParams.get("sort") === "budget" ? "budget" : ("rank" as const);
    const q = searchParams.get("q") || undefined;

    const items = await listCycleProposals(id, { category, location, sort, q });
    return apiOk(items);
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    assertSameOrigin(request);
    const session = await requireRole(["PERANGKAT", "ADMIN"]);
    const { id } = await context.params;
    const body = createProposalSchema.parse(await request.json());
    const created = await addProposalToCycle(id, body, session);
    return apiOk(created, 201);
  } catch (err) {
    return apiError(err);
  }
}
