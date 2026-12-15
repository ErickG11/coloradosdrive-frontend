"use client";
import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { useFetch } from "@/hooks/useFetch";
import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/errors";
import type { CertificateEnrollment, Eligibility } from "@/types/certificate";
import { CertificateRequirements } from "./CertificateRequirements";

export function AdminCertificateEligibility({ enrollmentId }: { enrollmentId: string }) {
  const path = encodeURIComponent(enrollmentId);
  const result = useFetch<Eligibility>(`/admin/certificates/eligibility/${path}`);
  const [evaluation, setEvaluation] = useState<CertificateEnrollment | null>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  async function evaluate() {
    setBusy(true);
    try {
      const next = await api.post<CertificateEnrollment>(`/admin/certificates/evaluate/${path}`);
      setEvaluation(next);
      if (next.certificate) toast.success("Certificado vigente disponible");
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : "No pudimos evaluar la matrícula. Intenta de nuevo.",
      );
    } finally {
      setBusy(false);
    }
  }
  const eligibility = evaluation?.eligibility ?? result.data;
  return (
    <section className="mt-4 space-y-3 border-t border-border pt-4">
      <h4 className="font-semibold text-text-primary">Certificado</h4>
      {result.isLoading ? (
        <p role="status" className="text-sm text-text-secondary">
          Consultando requisitos…
        </p>
      ) : result.error ? (
        <div className="space-y-2">
          <p role="alert" className="text-sm text-status-error">
            {result.error}
          </p>
          <Button type="button" variant="secondary" size="sm" onClick={result.refetch}>
            Reintentar
          </Button>
        </div>
      ) : eligibility ? (
        <>
          <CertificateRequirements eligibility={eligibility} admin />
          <Button size="sm" type="button" isLoading={busy} onClick={evaluate}>
            Evaluar y emitir
          </Button>
        </>
      ) : null}
      {evaluation && !evaluation.certificate ? (
        <p role="status" className="text-sm text-text-secondary">
          {evaluation.eligibility.eligible ? (
            <>
              La matrícula cumple los requisitos. Regenera el certificado desde{" "}
              <Link className="text-accent-red underline" href="/admin/certificados">
                Certificados
              </Link>
              .
            </>
          ) : (
            "La matrícula todavía tiene requisitos pendientes."
          )}
        </p>
      ) : null}
    </section>
  );
}
