"use client";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { downloadCertificate } from "@/lib/api/certificates";
import { ApiError } from "@/lib/api/errors";

export function CertificateDownload({ id, admin = false }: { id: string; admin?: boolean }) {
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  async function download() {
    setBusy(true);
    try {
      await downloadCertificate(id, admin);
      toast.success("Descarga del certificado iniciada");
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : "No pudimos descargar el certificado. Intenta de nuevo.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <Button
      type="button"
      variant={admin ? "secondary" : "primary"}
      isLoading={busy}
      onClick={download}
    >
      {admin ? "Descargar PDF" : "Descargar certificado (PDF)"}
    </Button>
  );
}
