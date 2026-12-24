import { apiFetchResponse } from "./client";
import { fileNameFromDisposition, saveReport } from "./reports";
import { ApiError } from "./errors";

export async function downloadReceipt(id: string, numero: string, admin: boolean) {
  const base = admin ? "/admin/comprobantes" : "/estudiantes/comprobantes";
  const response = await apiFetchResponse(`${base}/${encodeURIComponent(id)}/pdf`, {
    cache: "no-store",
  });
  const blob = await response.blob();
  if (!blob.size) throw new ApiError("El archivo está vacío. Intenta de nuevo.", 502);
  const url = saveReport({
    blob,
    fileName:
      fileNameFromDisposition(response.headers.get("Content-Disposition")) ??
      `comprobante-${numero}.pdf`,
  });
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
