"use client";
import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { studentPaymentApi, paymentError } from "@/lib/api/studentPayment";
import { shortDate } from "@/lib/utils/shortDate";
import { PaymentStatus } from "@/components/payments/PaymentStatus";
import { PaymentSteps } from "@/components/payments/PaymentSteps";
import { PaymentSummary } from "@/components/payments/PaymentSummary";
import { TestSimulator } from "@/components/payments/TestSimulator";
import styles from "@/components/payments/payments.module.css";
import type { PaymentConfiguration, PaymentQuote } from "@/types/studentPayment";
import type { useStudentPayment } from "./useStudentPayment";
import type { useStudentReservation } from "./useStudentReservation";
import { useToast } from "@/components/ui/Toast";
import type { CardTerms } from "@/types/installments";
const HostedFields = dynamic(
  () => import("./KushkiHostedFields").then((m) => m.KushkiHostedFields),
  { ssr: false },
);
interface Props {
  state: ReturnType<typeof useStudentPayment>;
  reservation: ReturnType<typeof useStudentReservation>;
  onBack: () => void;
  courseLabel?: string;
}
export function StudentPaymentStep({ state, reservation, onBack, courseLabel }: Props) {
  const toast = useToast();
  const [config, setConfig] = useState<PaymentConfiguration | null>(null);
  const [quote, setQuote] = useState<PaymentQuote | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [reload, setReload] = useState(0);
  const attempt = useRef<string | null>(null);
  const mutation = useRef(false);
  const current = state.payment;
  const reservationId = reservation.reservation?.id;
  useEffect(() => {
    let cancelled = false;
    studentPaymentApi
      .config()
      .then((v) => {
        if (!cancelled) setConfig(v);
      })
      .catch((e) => {
        if (!cancelled) setError(paymentError(e));
      });
    if (reservationId && reservation.live)
      studentPaymentApi
        .quote(reservationId)
        .then((v) => {
          if (!cancelled) setQuote(v);
        })
        .catch((e) => {
          if (!cancelled) setError(paymentError(e));
        });
    return () => {
      cancelled = true;
    };
  }, [reservationId, reservation.live, reload]);
  async function start() {
    if (!reservationId || !reservation.live || mutation.current || !state.ready || state.error)
      return;
    mutation.current = true;
    setBusy(true);
    setError(null);
    attempt.current ??= crypto.randomUUID();
    try {
      state.accept(await studentPaymentApi.begin(reservationId, attempt.current));
      reservation.refetch();
    } catch (e) {
      setError(paymentError(e));
      state.refresh();
      reservation.refetch();
    } finally {
      mutation.current = false;
      setBusy(false);
    }
  }
  async function resolve(result: "aprobado" | "rechazado" | "pendiente") {
    if (!current || mutation.current) return;
    mutation.current = true;
    setBusy(true);
    setError(null);
    try {
      const payment = await studentPaymentApi.simulate(current.id, result);
      state.accept(payment);
      if (payment.estado === "aprobado") toast.success("Pago confirmado.");
      reservation.refetch();
    } catch (e) {
      setError(paymentError(e));
      state.refresh();
    } finally {
      mutation.current = false;
      setBusy(false);
    }
  }
  async function charge(token: string, card?: CardTerms) {
    if (!current || mutation.current) return;
    mutation.current = true;
    setBusy(true);
    setSent(true);
    setError(null);
    try {
      const payment = card
        ? await studentPaymentApi.charge(current.id, token, card)
        : await studentPaymentApi.charge(current.id, token);
      state.accept(payment);
      if (payment.estado === "aprobado") toast.success("Pago confirmado.");
      reservation.refetch();
    } catch (e) {
      setError(paymentError(e));
      state.refresh();
    } finally {
      mutation.current = false;
      setBusy(false);
    }
  }
  function retry() {
    attempt.current = null;
    setSent(false);
    setError(null);
    void start();
  }
  const amount: PaymentQuote | null = current ?? quote;
  const plan = reservation.reservation?.plan;
  const practices = plan?.dias.length
    ? `Prácticas del ${shortDate(plan.dias[0].fecha)} al ${shortDate(plan.ultimaFecha)}, desde las ${plan.horaInicio}. ${plan.totalHoras} horas.`
    : null;
  const failure = error ?? state.error;
  const card =
    current?.estado === "pendiente" &&
    current.proveedor === "kushki" &&
    current.puedeCobrar === true &&
    !!config?.publicKey &&
    !sent;
  return (
    <div className={styles.checkout} data-payment-state={current?.estado}>
      <PaymentSteps
        current={current?.estado === "aprobado" ? 2 : 1}
        onSchedule={busy ? undefined : onBack}
      />
      <div className={styles.columns}>
        <aside className={styles.summary}>
          <PaymentSummary
            title={courseLabel ? `Curso Tipo ${courseLabel}` : "Tu curso de conducción"}
            practices={practices}
            amount={amount}
            vatRate={current?.ivaTarifa ?? config?.ivaTarifa ?? 0}
          />
        </aside>
        <Card title="Pago" className={styles.main}>
          {current?.estado === "aprobado" ? (
            <PaymentStatus
              tone="success"
              title="Pago confirmado. Tu matrícula está activa."
              next="Ya puedes entrar a tus contenidos, exámenes y horarios de práctica. Tu comprobante está en «Mis comprobantes»."
              reference={current.id}
            >
              {current.correoEnviado ? (
                <p className="mt-2 text-sm">Enviamos tu correo de bienvenida.</p>
              ) : null}
            </PaymentStatus>
          ) : current?.estado === "revision" ? (
            <PaymentStatus
              tone="warning"
              title="Recibimos tu pago y requiere revisión"
              next="No realices otro pago. Escribe a la escuela y envíale esta referencia."
              reference={current.id}
            />
          ) : current?.estado === "rechazado" ? (
            <PaymentStatus
              tone="error"
              title="No se pudo completar el pago"
              next="Tu matrícula sigue pendiente. Revisa los datos de tu tarjeta o usa otra, y crea otro intento."
              reference={current.id}
            >
              <Button
                className="mt-3"
                disabled={!reservation.live || busy || !!state.error}
                onClick={retry}
              >
                Crear otro intento
              </Button>
            </PaymentStatus>
          ) : current?.estado === "pendiente" ? (
            <>
              <PaymentStatus
                tone="info"
                title={card ? "Escribe los datos de tu tarjeta" : "Pago pendiente de confirmación"}
                next={
                  card
                    ? "Los datos de la tarjeta van directo a Kushki; la escuela no los guarda."
                    : "No inicies otro pago. Revisamos el estado solos; también puedes pulsar «Actualizar pago»."
                }
                reference={current.id}
              />
              {card && config ? (
                <HostedFields
                  key={current.id}
                  payment={current}
                  config={config}
                  onToken={charge}
                  disabled={busy || !reservation.live || !!state.error}
                />
              ) : null}
              {current.proveedor === "simulado" ? (
                <TestSimulator busy={busy} onResolve={(result) => void resolve(result)} />
              ) : null}
            </>
          ) : config?.proveedor === "manual" ? (
            <PaymentStatus
              tone="info"
              title="Paga en la escuela"
              next="Acércate a pagar en efectivo. Un administrador registra el pago y activa tu matrícula."
            />
          ) : (
            <>
              <p className="text-sm text-text-secondary">
                Revisa el resumen. Tu horario queda apartado mientras completas el pago.
              </p>
              <Button
                className="mt-4"
                isLoading={busy}
                disabled={!amount || !config || !reservation.live || !state.ready || !!failure}
                onClick={() => void start()}
              >
                Iniciar pago
              </Button>
            </>
          )}
          {failure ? (
            <div className="mt-5">
              <PaymentStatus
                tone="error"
                title="No pudimos confirmar el estado del pago"
                next={failure}
              >
                <Button
                  className="mt-3"
                  variant="secondary"
                  disabled={busy}
                  onClick={() => {
                    setError(null);
                    setReload((v) => v + 1);
                    state.refresh();
                    reservation.refetch();
                  }}
                >
                  Consultar estado
                </Button>
              </PaymentStatus>
            </div>
          ) : null}
          <div className="mt-6 flex flex-wrap gap-3 border-t border-border pt-4">
            <Button variant="secondary" disabled={busy} onClick={onBack}>
              Revisar horario
            </Button>
            {current ? (
              <Button variant="secondary" disabled={busy} onClick={state.refresh}>
                Actualizar pago
              </Button>
            ) : null}
          </div>
        </Card>
      </div>
    </div>
  );
}
