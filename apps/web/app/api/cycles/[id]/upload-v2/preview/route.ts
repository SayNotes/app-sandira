import { SandiraError, type ColumnMapping } from "@sandira/shared";
import { apiError, apiOk, assertSameOrigin } from "@/lib/api-response";
import { requireRole } from "@/lib/auth/guards";
import { previewCommitV2File } from "@/lib/services/v2-diff.service";

export const runtime = "nodejs";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    assertSameOrigin(request);
    const session = await requireRole(["PERANGKAT", "ADMIN"]);
    const { id } = await context.params;

    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      throw new SandiraError(
        "IMPORT_FILE_INVALID",
        "Pilih berkas APBDes (.csv atau .xlsx) terlebih dahulu.",
      );
    }

    const rawMapping = formData.get("mapping");
    let overrideMapping: Partial<ColumnMapping> | undefined;
    if (typeof rawMapping === "string" && rawMapping.trim()) {
      overrideMapping = JSON.parse(rawMapping) as Partial<ColumnMapping>;
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const preview = await previewCommitV2File(
      id,
      file.name,
      buffer,
      session,
      overrideMapping,
    );

    return apiOk(preview);
  } catch (err) {
    return apiError(err);
  }
}
