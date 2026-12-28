"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useMounted } from "@/hooks/useMounted";
import { studentPaymentApi, paymentError, paymentMoney } from "@/lib/api/studentPayment";
import type { PaymentConfiguration, StudentPayment } from "@/types/studentPayment";
import type { CardTerms, InstallmentAccount } from "@/types/installments";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { dueDate, INSTALLMENT_LABEL, INSTALLMENT_TONE, PAYMENT_LABEL } from "./installmentFormat";
import { PaymentStatus } from "./PaymentStatus";
import { PaymentSummary } from "./PaymentSummary";
import { TestSimulator } from "./TestSimulator";
import styles from "./payments.module.css";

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
    return error ? (
      <PaymentStatus tone="error" title="No pudimos consultar tus cuotas" next={error}>
        <Button className="mt-3" variant="secondary" onClick={() => void load()}>
          Reintentar
        </Button>
      </PaymentStatus>
    ) : (
      <p role="status">Consultando tus cuotas…</p>
    );
  if (!accounts.length) return <p>No tienes matrículas con saldo registrado.</p>;
  const vat = payment?.ivaTarifa ?? config?.ivaTarifa ?? 0;
  const card =
    payment?.estado === "pendiente" &&
    payment.proveedor === "kushki" &&
    !!payment.puedeCobrar &&
    !!config?.publicKey &&
    !sent;
  return (
    <div className="grid gap-5">
      {error ? <PaymentStatus tone="error" title="No se pudo continuar" next={error} /> : null}
      {payment ? (
        <div className={styles.columns}>
          <aside className={styles.summary}>
            <PaymentSummary title="Pago de cuota" amount={payment} vatRate={vat} />
          </aside>
          <Card className={styles.main}>
            {payment.estado === "aprobado" ? (
              <PaymentStatus
                tone="success"
                title="Pago confirmado"
                next="Tu comprobante está en «Mis comprobantes» y te lo enviamos por correo."
                reference={payment.id}
              />
            ) : payment.estado === "rechazado" ? (
              <PaymentStatus
                tone="error"
                title="El pago no se completó"
                next="Tu saldo no cambió. Elige la cuota y vuelve a intentarlo."
                reference={payment.id}
              />
            ) : payment.estado === "revision" ? (
              <PaymentStatus
                tone="warning"
                title="Recibimos tu pago y requiere revisión"
                next="No pagues otra vez. Escribe a la escuela y envíale esta referencia."
                reference={payment.id}
              />
            ) : (
              <>
                <PaymentStatus
                  tone="info"
                  title={card ? "Escribe los datos de tu tarjeta" : "Pendiente de confirmación"}
                  next={
                    card
                      ? "Los datos de la tarjeta van directo a Kushki; la escuela no los guarda."
                      : "No inicies otro pago. Revisamos el estado solos."
                  }
                  reference={payment.id}
                />
                {card && config ? (
                  <HostedFields
                    key={payment.id}
                    payment={payment}
                    config={config}
                    onToken={charge}
                    disabled={busy}
                  />
                ) : null}
                {payment.proveedor === "simulado" ? (
                  <TestSimulator
                    busy={busy}
                    onResolve={(result) =>
                      void run(() => studentPaymentApi.simulate(payment.id, result))
                    }
                  />
                ) : null}
              </>
            )}
          </Card>
        </div>
      ) : null}
      {accounts.map((account) => (
        <Card key={account.enrollmentId} title={`Curso Tipo ${account.tipo ?? "—"}`}>
          <p className="text-sm text-text-secondary">Saldo pendiente</p>
          <p className="font-display text-2xl font-semibold tabular-nums">
            {account.saldoCentavos === null ? "Por definir" : paymentMoney(account.saldoCentavos)}
          </p>
          {account.saldoCentavos && !account.cronogramaVigente ? (
            <p className="mt-2 text-sm">
              La escuela todavía no ha definido (o actualizado) tus cuotas.
            </p>
          ) : null}
          <ul className="mt-4 divide-y divide-border border-y border-border">
            {account.cuotas.map((cuota) => (
              <li key={cuota.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-4">
                <div className="min-w-0 flex-1 basis-48">
                  <p className="flex flex-wrap items-center gap-2 font-semibold">
                    Cuota {cuota.numero}
                    <StatusBadge
                      status={cuota.estado}
                      tone={INSTALLMENT_TONE[cuota.estado]}
                      label={INSTALLMENT_LABEL[cuota.estado]}
                    />
                  </p>
                  <p className="mt-1 text-sm text-text-secondary">
                    {cuota.estado === "vencida"
                      ? "Venció el "
                      : cuota.estado === "pagada"
                        ? "Vencimiento: "
                        : "Vence el "}
                    {dueDate(cuota.vence)}
                    {cuota.estado !== "pagada" && cuota.abonadoCentavos
                      ? ` · faltan ${paymentMoney(cuota.pendienteCentavos)}`
                      : ""}
                  </p>
                </div>
                <p className="font-semibold tabular-nums">{paymentMoney(cuota.montoCentavos)}</p>
                {cuota.estado !== "pagada" && config && config.proveedor !== "manual" ? (
                  <Button
                    className="max-sm:w-full"
                    variant="secondary"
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
              <summary className="min-h-11 cursor-pointer py-2 font-semibold">
                Historial de pagos
              </summary>
              <ul className="grid gap-1 text-sm">
                {account.pagos.map((p) => (
                  <li key={p.id}>
                    {dueDate(p.fecha)} · {paymentMoney(p.totalCentavos)} ·{" "}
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
