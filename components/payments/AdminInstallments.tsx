"use client";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { useMounted } from "@/hooks/useMounted";
import { adminInstallmentApi, paymentError, paymentMoney } from "@/lib/api/studentPayment";
import { parseCents } from "@/app/(admin)/admin/enrollments/wizard/payment";
import type { InstallmentAccount } from "@/types/installments";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { dueDate, INSTALLMENT_LABEL, INSTALLMENT_TONE } from "./installmentFormat";
import { DateField } from "@/components/ui/date/DateField";
import { schoolToday } from "@/lib/utils/birthDate";

interface Row {
  monto: string;
  vence: string;
}

function ScheduleEditor({
  account,
  onSaved,
}: {
  account: InstallmentAccount;
  onSaved: () => Promise<void>;
}) {
  const editable = account.cuotas.filter((c) => c.abonadoCentavos === 0);
  const fixed = account.cuotas
    .filter((c) => c.abonadoCentavos > 0)
    .reduce((sum, c) => sum + c.pendienteCentavos, 0);
  const [rows, setRows] = useState<Row[]>(() =>
    editable.map((c) => ({ monto: (c.montoCentavos / 100).toFixed(2), vence: c.vence })),
  );
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const mounted = useMounted();
  const target = (account.saldoCentavos ?? 0) - fixed;
  const total = rows.reduce((sum, r) => sum + (parseCents(r.monto) ?? 0), 0);
  const valid = rows.every((r) => !!parseCents(r.monto) && !!r.vence) && total === target;
  const change = (index: number, patch: Partial<Row>) =>
    setRows((list) => list.map((r, i) => (i === index ? { ...r, ...patch } : r)));
  async function save() {
    setBusy(true);
    setMessage(null);
    try {
      await adminInstallmentApi.define(
        account.enrollmentId,
        rows.map((r) => ({ montoCentavos: parseCents(r.monto)!, vence: r.vence })),
      );
      await onSaved();
      if (mounted()) setMessage("Cuotas guardadas.");
    } catch (e) {
      if (mounted()) setMessage(paymentError(e));
    } finally {
      if (mounted()) setBusy(false);
    }
  }
  return (
    <div className="mt-4 grid gap-3">
      {rows.map((row, index) => (
        <div key={index} className="flex flex-wrap items-end gap-3">
          <Input
            label={`Monto de la cuota nueva ${index + 1}`}
            inputMode="decimal"
            value={row.monto}
            disabled={busy}
            onChange={(e) => change(index, { monto: e.target.value })}
          />
          <DateField
            label={`Vencimiento de la cuota nueva ${index + 1}`}
            value={row.vence}
            min={schoolToday()}
            disabled={busy}
            onChange={(vence) => change(index, { vence })}
          />
          <Button
            type="button"
            variant="secondary"
            disabled={busy}
            onClick={() => setRows((list) => list.filter((_, i) => i !== index))}
          >
            Quitar
          </Button>
        </div>
      ))}
      <p className="text-sm">
        Por programar: {paymentMoney(target)} · Suma de las cuotas: {paymentMoney(total)}
      </p>
      <div className="flex flex-wrap gap-3">
        <Button
          type="button"
          variant="secondary"
          disabled={busy || rows.length >= 36}
          onClick={() => setRows((list) => [...list, { monto: "", vence: "" }])}
        >
          Agregar cuota
        </Button>
        <Button type="button" isLoading={busy} disabled={!valid} onClick={() => void save()}>
          Guardar cuotas
        </Button>
      </div>
      {message ? <p role="status">{message}</p> : null}
    </div>
  );
}

export function AdminInstallments({
  studentId,
  enrollmentId,
}: {
  studentId: string;
  enrollmentId?: string;
}) {
  const [accounts, setAccounts] = useState<InstallmentAccount[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const mounted = useMounted();
  const load = useCallback(async () => {
    try {
      const data = await adminInstallmentApi.list(studentId);
      if (!mounted()) return;
      setAccounts(data.matriculas);
      setVersion((v) => v + 1);
      setError(null);
    } catch (e) {
      if (mounted()) setError(paymentError(e));
    }
  }, [studentId, mounted]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial desde la API
    void load();
  }, [load]);
  const shown = accounts?.filter((a) => !enrollmentId || a.enrollmentId === enrollmentId);
  return (
    <Card title="Cuotas">
      {error ? <p role="alert">{error}</p> : null}
      {!accounts && !error ? <p role="status">Consultando cuotas…</p> : null}
      {shown && !shown.length ? <p>No hay matrículas con saldo.</p> : null}
      {shown?.map((account) => (
        <section key={account.enrollmentId} className="mt-3">
          <p className="font-semibold">
            Tipo {account.tipo ?? "—"} · Saldo:{" "}
            {account.saldoCentavos === null ? "por definir" : paymentMoney(account.saldoCentavos)}
          </p>
          {account.cuotas.length ? (
            <ul className="mt-2 divide-y divide-border border-y border-border text-sm">
              {account.cuotas.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
                  <span className="min-w-0 flex-1">
                    Cuota {c.numero} · {dueDate(c.vence)}
                    {c.abonadoCentavos && c.estado !== "pagada"
                      ? ` · abonado ${paymentMoney(c.abonadoCentavos)}`
                      : ""}
                  </span>
                  <span className="font-semibold tabular-nums">
                    {paymentMoney(c.montoCentavos)}
                  </span>
                  <StatusBadge
                    status={c.estado}
                    tone={INSTALLMENT_TONE[c.estado]}
                    label={INSTALLMENT_LABEL[c.estado]}
                  />
                </li>
              ))}
            </ul>
          ) : null}
          {account.saldoCentavos ? (
            <ScheduleEditor
              key={`${account.enrollmentId}-${version}`}
              account={account}
              onSaved={load}
            />
          ) : null}
        </section>
      ))}
    </Card>
  );
}
