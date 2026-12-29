"use client";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { useFetch } from "@/hooks/useFetch";
import { ApiError } from "@/lib/api/errors";
import { downloadReceipt } from "@/lib/api/receipts";
import { formatMoneyFromCents } from "@/lib/utils/money";
import { shortDate } from "@/lib/utils/shortDate";
import type { Receipt } from "@/types/receipt";

const METHODS = { kushki: "Tarjeta", manual: "Efectivo", simulado: "Prueba" } as const;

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
        <li key={receipt.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-4">
          <div className="min-w-0 flex-1 basis-56 text-sm">
            <p className="break-words font-semibold text-text-primary">{receipt.concepto}</p>
            <p className="mt-1 text-text-secondary">
              {shortDate(receipt.fecha)} · {METHODS[receipt.metodo]} · {receipt.numero}
            </p>
          </div>
          <p className="font-semibold tabular-nums">
            {formatMoneyFromCents(receipt.montoCentavos)}
          </p>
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
