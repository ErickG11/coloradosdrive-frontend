"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useMounted } from "@/hooks/useMounted";
import { studentPaymentApi, paymentError, paymentMoney } from "@/lib/api/studentPayment";
import type { PaymentConfiguration, StudentPayment } from "@/types/studentPayment";
import type { CardTerms, InstallmentAccount } from "@/types/installments";
import { dueDate, INSTALLMENT_LABEL, PAYMENT_LABEL } from "./installmentFormat";

const HostedFields = dynamic(
  () =>
    import("@/components/student-enrollment/KushkiHostedFields").then((m) => m.KushkiHostedFields),
  { ssr: false },
);

export function StudentInstallments() {
  const [accounts, setAccounts] = useState<InstallmentAccount[] | null>(null);
  const [config, setConfig] = useState<PaymentConfiguration | null>(null);
  const [payment, setPayment] = useState<StudentPayment | null>(null);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mutation = useRef(false);
  const mounted = useMounted();

  const load = useCallback(async () => {
    try {
      const [list, settings] = await Promise.all([
        studentPaymentApi.installments(),
        studentPaymentApi.config(),
      ]);
      if (!mounted()) return;
      setAccounts(list.matriculas);
      setConfig(settings);
    } catch (e) {
      if (mounted()) setError(paymentError(e));
    }
  }, [mounted]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial desde la API
    void load();
  }, [load]);

  // Solo el webhook confirma: mientras tanto se consulta el estado.
  const pendingId = payment?.estado === "pendiente" && sent ? payment.id : null;
  useEffect(() => {
    if (!pendingId) return;
    const timer = window.setInterval(() => {
      void studentPaymentApi
        .get(pendingId)
        .then((result) => {
          if (!mounted()) return;
          setPayment(result);
          if (result.estado !== "pendiente") void load();
        })
        .catch(() => undefined);
    }, 10_000);
    return () => window.clearInterval(timer);
  }, [pendingId, load, mounted]);

  async function run(action: () => Promise<StudentPayment>) {
    if (mutation.current) return;
    mutation.current = true;
    setBusy(true);
    setError(null);
    try {
      const result = await action();
      if (!mounted()) return;
      setPayment(result);
      if (result.estado !== "pendiente") await load();
    } catch (e) {
      if (!mounted()) return;
      setError(paymentError(e));
      await load();
    } finally {
      mutation.current = false;
      if (mounted()) setBusy(false);
    }
  }
  function pay(installmentId: string) {
    setSent(false);
    // El servidor reemplaza un intento sin enviar y bloquea si ya hay uno en curso.
    void run(() => studentPaymentApi.payInstallment(installmentId, crypto.randomUUID()));
  }
  async function charge(token: string, card?: CardTerms) {
    if (!payment) return;
    setSent(true);
    await run(() => studentPaymentApi.charge(payment.id, token, card));
  }

  if (!accounts)
    return error ? <p role="alert">{error}</p> : <p role="status">Consultando tus cuotas…</p>;
  if (!accounts.length) return <p>No tienes matrículas con saldo registrado.</p>;
  return (
    <div className="space-y-5">
      {error ? <p role="alert">{error}</p> : null}
      {payment ? (
        <Card title="Pago de cuota">
          <p>
            {paymentMoney(payment.totalCentavos)} · IVA{" "}
            {payment.ivaTarifa ?? config?.ivaTarifa ?? 0}%
            {payment.recargoCentavos
              ? ` · incluye recargo ${paymentMoney(payment.recargoCentavos)}`
              : ""}
          </p>
          {payment.estado === "aprobado" ? (
            <p role="status" className="mt-2 font-semibold text-status-success">
              Pago confirmado. Tu comprobante está en Mis comprobantes y te lo enviamos por correo.
            </p>
          ) : payment.estado === "rechazado" ? (
            <p role="alert" className="mt-2">
              El pago no se completó. Tu saldo no cambió; puedes intentarlo de nuevo.
            </p>
          ) : payment.estado === "revision" ? (
            <p role="alert" className="mt-2">
              Recibimos tu pago y requiere revisión. No pagues otra vez; contacta a la escuela.
            </p>
          ) : (
            <>
              <p role="status" className="mt-2">
                Pendiente de confirmación. No inicies otro pago.
              </p>
              {payment.proveedor === "simulado" ? (
                <div className="mt-4 flex flex-wrap gap-3">
                  <Button
                    disabled={busy}
                    onClick={() =>
                      void run(() => studentPaymentApi.simulate(payment.id, "aprobado"))
                    }
                  >
                    Aprobar (simulado)
                  </Button>
                  <Button
                    variant="secondary"
                    disabled={busy}
                    onClick={() =>
                      void run(() => studentPaymentApi.simulate(payment.id, "rechazado"))
                    }
                  >
                    Rechazar (simulado)
                  </Button>
                </div>
              ) : payment.puedeCobrar && config?.publicKey && !sent ? (
                <HostedFields
                  key={payment.id}
                  payment={payment}
                  config={config}
                  onToken={charge}
                  disabled={busy}
                />
              ) : null}
            </>
          )}
        </Card>
      ) : null}
      {accounts.map((account) => (
        <Card key={account.enrollmentId} title={`Curso Tipo ${account.tipo ?? "—"}`}>
          <p className="font-semibold">
            Saldo pendiente:{" "}
            {account.saldoCentavos === null ? "por definir" : paymentMoney(account.saldoCentavos)}
          </p>
          {account.saldoCentavos && !account.cronogramaVigente ? (
            <p className="mt-2 text-sm">
              La escuela todavía no ha definido (o actualizado) tus cuotas.
            </p>
          ) : null}
          <ul className="mt-3 grid gap-3">
            {account.cuotas.map((cuota) => (
              <li
                key={cuota.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-border p-3"
              >
                <div>
                  <p className="font-semibold">
                    Cuota {cuota.numero} · {paymentMoney(cuota.montoCentavos)}
                  </p>
                  <p className="text-sm text-text-secondary">
                    {INSTALLMENT_LABEL[cuota.estado]} · vence {dueDate(cuota.vence)}
                    {cuota.estado !== "pagada" && cuota.abonadoCentavos
                      ? ` · faltan ${paymentMoney(cuota.pendienteCentavos)}`
                      : ""}
                  </p>
                </div>
                {cuota.estado !== "pagada" && config && config.proveedor !== "manual" ? (
                  <Button
                    disabled={busy || !account.cronogramaVigente}
                    onClick={() => pay(cuota.id)}
                  >
                    Pagar {paymentMoney(cuota.pendienteCentavos + account.recargoCentavos)}
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
          {config?.proveedor === "manual" && account.saldoCentavos ? (
            <p className="mt-3 text-sm">Paga en efectivo en la escuela.</p>
          ) : null}
          {account.pagos.length ? (
            <details className="mt-4">
              <summary className="cursor-pointer font-semibold">Historial de pagos</summary>
              <ul className="mt-2 grid gap-1 text-sm">
                {account.pagos.map((p) => (
                  <li key={p.id}>
                    {dueDate(p.fecha.slice(0, 10))} · {paymentMoney(p.totalCentavos)} ·{" "}
                    {p.proveedor === "manual" ? "Efectivo" : "Tarjeta"}
                    {p.diferidoMeses ? ` a ${p.diferidoMeses} meses` : ""} ·{" "}
                    {PAYMENT_LABEL[p.estado]}
                  </li>
                ))}
              </ul>
            </details>
          ) : null}
        </Card>
      ))}
    </div>
  );
}
