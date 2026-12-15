import { apiFetchResponse } from "./client";
import { fileNameFromDisposition, saveReport } from "./reports";
import { ApiError } from "./errors";

export async function downloadCertificate(id: string, admin: boolean) {
  const response = await apiFetchResponse(
    `${admin ? "/admin" : ""}/certificates/${encodeURIComponent(id)}/pdf`,
    { cache: "no-store" },
  );
  const blob = await response.blob();
  if (!blob.size) throw new ApiError("El archivo está vacío. Intenta de nuevo.", 502);
  const url = saveReport({
    blob,
    fileName:
      fileNameFromDisposition(response.headers.get("Content-Disposition")) ??
      `certificado-${id}.pdf`,
  });
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
