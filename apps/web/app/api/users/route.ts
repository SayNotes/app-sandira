import { createStaffUserSchema } from "@sandira/shared";
import { apiError, apiOk, assertSameOrigin } from "@/lib/api-response";
import { requireRole } from "@/lib/auth/guards";
import {
  createStaffAccount,
  listStaffAccounts,
} from "@/lib/services/cycle.service";

export async function GET() {
  try {
    await requireRole(["ADMIN"]);
    const staff = await listStaffAccounts();
    return apiOk(staff);
  } catch (err) {
    return apiError(err);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    await requireRole(["ADMIN"]);
    const body = createStaffUserSchema.parse(await request.json());
    const created = await createStaffAccount(body);
    return apiOk(created, 201);
  } catch (err) {
    return apiError(err);
  }
}
