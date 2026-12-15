"use client";
import { useEffect, useState } from "react";
import { CertificateDownload } from "@/components/certificates/CertificateDownload";
import { graduationDate } from "@/components/certificates/CertificateRequirements";
import { Button } from "@/components/ui/Button";
import { DataTable, type DataColumn } from "@/components/ui/DataTable";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Pagination } from "@/components/ui/Pagination";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useToast } from "@/components/ui/Toast";
import { useFetch } from "@/hooks/useFetch";
import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/errors";
import { formatPracticeDateTime } from "@/lib/utils/schoolTime";
import type { Certificate, CertificatePage } from "@/types/certificate";

type Action = { kind: "revoke" | "regenerate"; item: Certificate };
const pageSize = 20;
const field =
  "min-h-11 w-full rounded-md border border-border bg-bg-surface px-3 text-sm text-text-primary focus-visible:outline-2 focus-visible:outline-accent-red";
export default function AdminCertificatesPage() {
  const [draft, setDraft] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [courseType, setCourseType] = useState("");
  const [page, setPage] = useState(1);
  const [action, setAction] = useState<Action | null>(null);
  const [reason, setReason] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(draft.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [draft]);
  const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
  if (search) params.set("q", search);
  if (status) params.set("status", status);
  if (courseType) params.set("courseType", courseType);
  const result = useFetch<CertificatePage>(`/admin/certificates?${params}`);
  const length = Array.from(reason.trim()).length;
  const invalid = length < 10 || length > 500;
  function open(kind: Action["kind"], item: Certificate) {
    setReason("");
    setSubmitted(false);
    setAction({ kind, item });
  }
  async function confirm(event: React.FormEvent) {
    event.preventDefault();
    if (!action || busy) return;
    setSubmitted(true);
    if (action.kind === "revoke" && invalid) return;
    setBusy(true);
    try {
      await api.post<Certificate>(
        `/admin/certificates/${encodeURIComponent(action.item.id)}/${action.kind}`,
        action.kind === "revoke" ? { reason: reason.trim() } : undefined,
      );
      toast.success(action.kind === "revoke" ? "Certificado revocado" : "Certificado regenerado");
      setAction(null);
      result.refetch();
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : "No pudimos actualizar el certificado. Intenta de nuevo.",
      );
      if (error instanceof ApiError && error.status === 409 && action.kind === "regenerate") {
        setAction(null);
        result.refetch();
      }
    } finally {
      setBusy(false);
    }
  }
  const columns: DataColumn<Certificate>[] = [
    {
      key: "student",
      className: "md:px-2 xl:px-4",
      header: "Alumno",
      render: (row) => (
        <span className="[overflow-wrap:anywhere] font-semibold text-text-primary">
          {row.full_name}
        </span>
      ),
    },
    {
      key: "course",
      className: "md:px-2 xl:px-4",
      header: "Curso",
      render: (row) => `Tipo ${row.course_type}`,
    },
    {
      key: "graduation",
      className: "md:px-2 xl:px-4",
      header: "Graduación",
      render: (row) => graduationDate(row.graduation_date),
    },
    {
      key: "issued",
      className: "md:px-2 xl:px-4",
      header: "Emisión",
      render: (row) => formatPracticeDateTime(row.issued_at, true),
    },
    {
      key: "status",
      className: "md:px-2 xl:px-4",
      header: "Estado",
      render: (row) => (
        <StatusBadge
          status={row.status}
          tone={row.status === "vigente" ? "success" : "neutral"}
          label={row.status === "vigente" ? "Vigente" : "Revocado"}
        />
      ),
    },
    {
      key: "actions",
      className: "max-lg:col-span-2 md:px-2 xl:px-4",
      header: "Acciones",
      mobileLabel: false,
      render: (row) => (
        <div className="flex flex-wrap items-center justify-end gap-2">
          <CertificateDownload id={row.id} admin />
          {row.status === "vigente" ? (
            <Button type="button" variant="secondary" onClick={() => open("revoke", row)}>
              Revocar
            </Button>
          ) : null}
          <Button type="button" variant="secondary" onClick={() => open("regenerate", row)}>
            Regenerar
          </Button>
        </div>
      ),
    },
  ];
  return (
    <section className="min-w-0 space-y-5">
      <h1 className="font-display text-2xl font-semibold text-text-primary">Certificados</h1>
      <div className="grid gap-3 sm:grid-cols-[2fr_1fr_1fr]">
        <Input
          label="Buscar por nombre"
          value={draft}
          maxLength={120}
          onChange={(event) => setDraft(event.target.value)}
        />
        <label className="grid min-w-0 gap-1 text-sm font-medium">
          Estado
          <select
            className={field}
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
          >
            <option value="">Todos</option>
            <option value="vigente">Vigente</option>
            <option value="revocado">Revocado</option>
          </select>
        </label>
        <label className="grid min-w-0 gap-1 text-sm font-medium">
          Tipo de curso
          <select
            className={field}
            value={courseType}
            onChange={(event) => {
              setCourseType(event.target.value);
              setPage(1);
            }}
          >
            <option value="">Todos</option>
            <option value="A">Tipo A</option>
            <option value="B">Tipo B</option>
          </select>
        </label>
      </div>
      <DataTable
        mobileCards="tablet"
        columns={columns}
        rows={result.data?.items ?? []}
        getRowKey={(row) => row.id}
        caption="Certificados de graduación"
        isLoading={result.isLoading}
        loadingLabel="Cargando certificados"
        error={result.error}
        onRetry={result.refetch}
        empty={<p className="text-text-secondary">No hay certificados con estos filtros.</p>}
      />
      {result.data && !result.error ? (
        <Pagination
          total={result.data.total}
          page={page}
          pageSize={pageSize}
          singular="certificado"
          plural="certificados"
          onPageChange={setPage}
          disabled={result.isLoading || draft.trim() !== search}
        />
      ) : null}
      <Modal
        isOpen={action !== null}
        onClose={() => {
          if (!busy) setAction(null);
        }}
        title={action?.kind === "revoke" ? "Revocar certificado" : "Regenerar certificado"}
      >
        {action ? (
          <form onSubmit={confirm} className="space-y-4">
            <p className="break-words font-semibold">{action.item.full_name}</p>
            {action.kind === "revoke" ? (
              <>
                <p className="text-sm text-text-secondary">
                  El alumno dejará de poder descargar este certificado y la página pública lo
                  marcará como revocado.
                </p>
                <label htmlFor="certificate-reason" className="text-sm font-medium">
                  Motivo de revocación
                </label>
                <textarea
                  id="certificate-reason"
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  rows={4}
                  disabled={busy}
                  aria-invalid={submitted && invalid}
                  aria-describedby={
                    submitted && invalid ? "reason-count reason-error" : "reason-count"
                  }
                  className={field + " py-2"}
                />
                <p id="reason-count" className="text-sm text-text-secondary">
                  {length} / 500 caracteres
                </p>
                {submitted && invalid ? (
                  <p id="reason-error" role="alert" className="text-sm text-status-error">
                    Escribe un motivo de 10 a 500 caracteres.
                  </p>
                ) : null}
              </>
            ) : (
              <p className="text-sm text-text-secondary">
                Se creará un certificado con un código de verificación nuevo. El certificado
                anterior quedará revocado.
              </p>
            )}
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                disabled={busy}
                onClick={() => setAction(null)}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                variant={action.kind === "revoke" ? "danger" : "primary"}
                isLoading={busy}
              >
                {action.kind === "revoke" ? "Confirmar revocación" : "Confirmar regeneración"}
              </Button>
            </div>
          </form>
        ) : null}
      </Modal>
    </section>
  );
}
