"use client";
import { useId, useState } from "react";
import { paymentMoney } from "@/lib/api/studentPayment";
import type { PaymentQuote } from "@/types/studentPayment";
import styles from "./payments.module.css";

export function PaymentSummary({
  title,
  practices,
  amount,
  vatRate,
}: {
  title: string;
  practices?: string | null;
  amount: PaymentQuote | null;
  vatRate: number;
}) {
  const [open, setOpen] = useState(false);
  const detailId = useId();
  return (
    <section aria-label="Resumen del pedido" className={styles.sheet}>
      <p className={styles.school}>Colorados Drive</p>
      <h3 className="mt-1 font-display text-lg font-semibold">{title}</h3>
      {amount ? (
        <>
          <button
            type="button"
            className={styles.detailToggle}
            aria-expanded={open}
            aria-controls={detailId}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? "Ocultar detalle" : "Ver detalle"}
          </button>
          <div id={detailId} className={styles.detail} data-open={open}>
            {practices ? <p className="mt-2 text-sm text-text-secondary">{practices}</p> : null}
            <dl className="mt-3 grid gap-2">
              <div className={styles.line}>
                <dt>Precio del curso</dt>
                <dd>{paymentMoney(amount.subtotalCentavos)}</dd>
              </div>
              <div className={styles.line}>
                <dt>Recargo</dt>
                <dd>{paymentMoney(amount.recargoCentavos)}</dd>
              </div>
              <div className={styles.line}>
                <dt>IVA {vatRate}%</dt>
                <dd>{paymentMoney(amount.ivaCentavos)}</dd>
              </div>
            </dl>
          </div>
          <dl className={styles.total}>
            <dt className="text-sm font-semibold">Total a pagar</dt>
            <dd>{paymentMoney(amount.totalCentavos)}</dd>
          </dl>
        </>
      ) : (
        <p role="status" className="mt-3 text-sm">
          Consultando el importe…
        </p>
      )}
    </section>
  );
}
