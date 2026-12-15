"use client";
import { useEffect, useState } from "react";
import { EnrollmentBrand, EnrollmentIcon } from "@/components/inscripcion/EnrollmentVisual";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { env } from "@/lib/utils/env";
import type { Verification } from "@/types/certificate";
import { graduationDate } from "./CertificateRequirements";

type Result = Verification | { estado: "cargando" | "ausente" | "limitado" | "error" };
const validCode = /^[A-Za-z0-9_-]{43}$/;

export function CertificateVerification({ code }: { code: string }) {
  const [result, setResult] = useState<Result>(() => ({
    estado: validCode.test(code) ? "cargando" : "ausente",
  }));
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!validCode.test(code)) return;
    const controller = new AbortController();
    async function lookup() {
      try {
        const response = await fetch(`${env.NEXT_PUBLIC_API_URL}/public/certificates/${code}`, {
          cache: "no-store",
          credentials: "omit",
          referrerPolicy: "no-referrer",
          signal: controller.signal,
        });
        const value: Result = response.ok
          ? ((await response.json()) as Verification)
          : {
              estado:
                response.status === 404
                  ? "ausente"
                  : response.status === 429
                    ? "limitado"
                    : "error",
            };
        if (!controller.signal.aborted) setResult(value);
      } catch {
        if (!controller.signal.aborted) setResult({ estado: "error" });
      }
    }
    void lookup();
    return () => controller.abort();
  }, [code, attempt]);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-xl flex-col px-4 py-6 sm:px-8 sm:py-10">
      <header className="mb-8 flex items-center justify-between gap-4">
        <EnrollmentBrand />
        <ThemeToggle />
      </header>
      <Card
        title="Verificación de certificado"
        titleAs="h1"
        className="border-t-2 border-t-accent-red"
      >
        <div
          aria-live="polite"
          aria-busy={result.estado === "cargando"}
          className="space-y-4 break-words"
        >
          {result.estado === "cargando" ? <p>Consultando el registro…</p> : null}
          {result.estado === "válido" ? (
            <>
              <StatusBadge status="verificado" tone="success" label="Certificado verificado" />
              <p className="text-xl font-semibold text-text-primary">{result.nombre}</p>
              <dl className="space-y-2 text-sm">
                <div>
                  <dt className="text-text-secondary">Curso</dt>
                  <dd>Tipo {result.tipoCurso}</dd>
                </div>
                <div>
                  <dt className="text-text-secondary">Fecha de graduación</dt>
                  <dd>{graduationDate(result.fechaGraduacion)}</dd>
                </div>
              </dl>
            </>
          ) : null}
          {result.estado === "revocado" ? (
            <p>Este certificado fue revocado y ya no es válido.</p>
          ) : null}
          {result.estado === "ausente" ? (
            <p>No encontramos un certificado con este código.</p>
          ) : null}
          {result.estado === "limitado" ? (
            <p>Demasiadas consultas. Intenta de nuevo en unos minutos.</p>
          ) : null}
          {result.estado === "error" ? (
            <>
              <p>No pudimos verificar en este momento. Intenta de nuevo.</p>
              <Button
                onClick={() => {
                  setResult({ estado: "cargando" });
                  setAttempt((value) => value + 1);
                }}
              >
                Reintentar
              </Button>
            </>
          ) : null}
        </div>
      </Card>
      <p className="mt-5 flex items-start gap-2 text-sm text-text-secondary">
        <span className="size-5 shrink-0">
          <EnrollmentIcon name="shield" />
        </span>
        La verificación consulta directamente el registro de la escuela.
      </p>
    </main>
  );
}
