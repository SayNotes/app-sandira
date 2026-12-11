import { SandiraError } from "@sandira/shared";
import { apiError, apiOk, assertSameOrigin } from "@/lib/api-response";
import { requireRole } from "@/lib/auth/guards";
import { importProposalsCsvInDraft } from "@/lib/services/cycle.service";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    assertSameOrigin(request);
    const session = await requireRole(["PERANGKAT", "ADMIN"]);
    const { id } = await context.params;

    const contentType = request.headers.get("content-type") ?? "";
    let csvText = "";

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const file = formData.get("file");
      if (!(file instanceof File)) {
        throw new SandiraError("IMPORT_FILE_INVALID", "Pilih berkas CSV usulan terlebih dahulu.");
      }
      csvText = await file.text();
    } else {
      const json = (await request.json()) as { csv?: string };
      csvText = json.csv ?? "";
    }

    if (!csvText.trim()) {
      throw new SandiraError("IMPORT_FILE_INVALID", "Isi berkas CSV usulan kosong.");
    }

    const result = await importProposalsCsvInDraft(id, csvText, session);
    return apiOk(result, 201);
  } catch (err) {
    return apiError(err);
  }
}
