"use client";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { useFetch } from "@/hooks/useFetch";
import { ApiError } from "@/lib/api/errors";
import { downloadReceipt } from "@/lib/api/receipts";
import { formatMoneyFromCents } from "@/lib/utils/money";
import { formatPracticeDateTime } from "@/lib/utils/schoolTime";
import type { Receipt } from "@/types/receipt";

/** Con studentId consulta como administrador; sin él, los del alumno autenticado. */
export function ReceiptList({ studentId }: { studentId?: string }) {
  const { data, isLoading, error, refetch } = useFetch<Receipt[]>(
    studentId ? `/admin/comprobantes/alumnos/${studentId}` : "/estudiantes/comprobantes",
  );
  const [busy, setBusy] = useState<string | null>(null);
  const toast = useToast();

  async function download(receipt: Receipt) {
    setBusy(receipt.id);
    try {
      await downloadReceipt(receipt.id, receipt.numero, Boolean(studentId));
      toast.success("Descarga del comprobante iniciada");
    } catch (failure) {
      toast.error(
        failure instanceof ApiError
          ? failure.message
          : "No pudimos descargar el comprobante. Intenta de nuevo.",
      );
    } finally {
      setBusy(null);
    }
  }

  if (isLoading)
    return (
      <p role="status" className="text-sm text-text-secondary">
        Cargando comprobantes…
      </p>
    );
  if (error)
    return (
      <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-accent-red">
        <span>No se pudieron cargar los comprobantes. {error}</span>
        <Button type="button" variant="secondary" size="sm" onClick={refetch}>
          Reintentar
        </Button>
      </div>
    );
  if (!Array.isArray(data) || data.length === 0)
    return <p className="text-sm text-text-secondary">Todavía no hay comprobantes de pago.</p>;
  return (
    <ul className="divide-y divide-border">
      {data.map((receipt) => (
        <li key={receipt.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
          <div className="min-w-0 text-sm">
            <p className="font-semibold text-text-primary">
              {receipt.numero} · {formatMoneyFromCents(receipt.montoCentavos)}
            </p>
            <p className="break-words text-text-secondary">{receipt.concepto}</p>
            <p className="text-text-secondary">{formatPracticeDateTime(receipt.fecha, true)}</p>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            aria-label={`Descargar comprobante ${receipt.numero}`}
            isLoading={busy === receipt.id}
            disabled={busy !== null}
            onClick={() => void download(receipt)}
          >
            Descargar PDF
          </Button>
        </li>
      ))}
    </ul>
  );
}
