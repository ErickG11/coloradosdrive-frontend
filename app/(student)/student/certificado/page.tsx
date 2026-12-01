"use client";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/Toast";
import { ContactoWhatsApp } from "@/components/inscripcion/ContactoWhatsApp";
import { CertificateDownload } from "@/components/certificates/CertificateDownload";
import {
  CertificateRequirements,
  graduationDate,
} from "@/components/certificates/CertificateRequirements";
import { useFetch } from "@/hooks/useFetch";
import { formatPracticeDateTime } from "@/lib/utils/schoolTime";
import type { IndividualEnrollmentAccess } from "@/types/individualEnrollmentAccess";
import type { CertificateEnrollment } from "@/types/certificate";

export default function StudentCertificatePage() {
  const result = useFetch<CertificateEnrollment[]>("/certificates/me");
  const access = useFetch<IndividualEnrollmentAccess>("/estudiantes/inscripcion/matriculas");
  const toast = useToast();
  async function copy(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      toast.success("Código de verificación copiado");
    } catch {
      toast.error("No pudimos copiar el código. Puedes seleccionarlo y copiarlo.");
    }
  }
  return (
    <section className="min-w-0 space-y-5">
      <h1 className="font-display text-2xl font-semibold text-text-primary">Mi certificado</h1>
      {result.isLoading ? (
        <Card role="status" aria-busy="true">
          <span className="sr-only">Cargando matrículas</span>
          <div className="h-44 rounded-md bg-bg-sunken motion-safe:animate-pulse" />
        </Card>
      ) : result.error ? (
        <EmptyState
          error
          title="No se pudieron cargar los certificados"
          description={result.error}
          action={<Button onClick={result.refetch}>Reintentar</Button>}
        />
      ) : !result.data?.length ? (
        <EmptyState
          title="Aún no tienes matrículas"
          description="Cuando te matricules, aquí podrás consultar los requisitos de tu certificado."
        />
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {result.data.map(({ eligibility, certificate }, index) => {
            const type =
              certificate?.course_type ??
              access.data?.enrollments.find((item) => item.id === eligibility.enrollmentId)?.type;
            const title = type ? `Matrícula ${index + 1} · Tipo ${type}` : `Matrícula ${index + 1}`;
            return (
              <Card
                key={eligibility.enrollmentId}
                title={title}
                className={
                  certificate?.status === "vigente" ? "border-t-2 border-t-accent-red" : undefined
                }
              >
                {certificate?.status === "vigente" ? (
                  <div className="space-y-4">
                    <StatusBadge status="vigente" tone="success" label="Vigente" />
                    <p className="break-words text-xl font-semibold text-text-primary">
                      {certificate.full_name}
                    </p>
                    <dl className="grid gap-3 text-sm text-text-secondary sm:grid-cols-2">
                      <div>
                        <dt>Curso</dt>
                        <dd className="font-semibold text-text-primary">
                          Tipo {certificate.course_type}
                        </dd>
                      </div>
                      <div>
                        <dt>Graduación</dt>
                        <dd className="font-semibold text-text-primary">
                          {graduationDate(certificate.graduation_date)}
                        </dd>
                      </div>
                      <div>
                        <dt>Emisión</dt>
                        <dd className="font-semibold text-text-primary">
                          {formatPracticeDateTime(certificate.issued_at, true)}
                        </dd>
                      </div>
                    </dl>
                    <div className="space-y-2 rounded-md bg-bg-sunken p-3">
                      <p className="text-sm font-medium">Código de verificación</p>
                      <code className="block break-all text-sm">
                        {certificate.verification_code}
                      </code>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => void copy(certificate.verification_code)}
                      >
                        Copiar código
                      </Button>
                    </div>
                    <CertificateDownload id={certificate.id} />
                  </div>
                ) : certificate?.status === "revocado" ? (
                  <div className="space-y-3">
                    <StatusBadge status="revocado" label="Revocado" />
                    <p className="text-text-secondary">
                      Tu certificado fue revocado. Comunícate con la escuela.
                    </p>
                    <ContactoWhatsApp />
                  </div>
                ) : (
                  <div className="space-y-4">
                    <StatusBadge status="pendiente" label="En progreso" />
                    <CertificateRequirements eligibility={eligibility} />
                    <p className="text-sm text-text-secondary">
                      Tu certificado se emite automáticamente cuando cumples los tres requisitos a
                      la vez.
                    </p>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </section>
  );
}
