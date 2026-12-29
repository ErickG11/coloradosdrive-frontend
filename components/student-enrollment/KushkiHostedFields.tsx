"use client";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import type { ICard } from "@kushki/js-sdk/Card";
import { Button } from "@/components/ui/Button";
import { DeferredSelector } from "@/components/payments/DeferredSelector";
import type { CardTerms } from "@/types/installments";
import type { StudentPayment, PaymentConfiguration } from "@/types/studentPayment";
interface Props {
  payment: StudentPayment;
  config: PaymentConfiguration;
  onToken: (token: string, card?: CardTerms) => Promise<void>;
  disabled: boolean;
}
export function KushkiHostedFields({ payment, config, onToken, disabled }: Props) {
  const prefix = `kushki-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const root = useRef<HTMLFormElement>(null);
  const instance = useRef<ICard | null>(null);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const mounted = useRef(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState(0);
  const card = useRef<CardTerms | undefined>(undefined);
  useEffect(() => {
    let cancelled = false;
    mounted.current = true;
    const container = root.current;
    queue.current = queue.current.then(async () => {
      if (cancelled || !container || !config.publicKey) return;
      try {
        const [{ init }, { initCardToken }] = await Promise.all([
          import("@kushki/js-sdk"),
          import("@kushki/js-sdk/Card"),
        ]);
        if (cancelled) return;
        const sdk = await init({ publicCredentialId: config.publicKey, inTest: config.inTest });
        if (cancelled) return;
        const computed = getComputedStyle(container);
        const token = (name: string) => computed.getPropertyValue(name).trim();
        const card = await initCardToken(sdk, {
          currency: "USD",
          isSubscription: false,
          preventAutofill: true,
          amount: { subtotalIva0: payment.totalCentavos / 100, subtotalIva: 0, iva: 0, ice: 0 },
          fields: {
            cardholderName: {
              selector: `#${prefix}-name`,
              label: "Nombre del titular",
              isRequired: true,
            },
            cardNumber: {
              selector: `#${prefix}-number`,
              label: "Número de tarjeta",
              isRequired: true,
            },
            expirationDate: {
              selector: `#${prefix}-expiry`,
              label: "Vencimiento",
              isRequired: true,
            },
            cvv: { selector: `#${prefix}-cvv`, label: "Código de seguridad", isRequired: true },
          },
          // Misma tipografía, altura (44px) y foco que los demás campos del sistema.
          styles: {
            input: {
              color: computed.color,
              "font-family": computed.fontFamily,
              "font-size": "16px",
              padding: "0 12px",
              height: "44px",
              border: `1px solid ${token("--color-border-strong")}`,
              "border-radius": "8px",
              "box-sizing": "border-box",
            },
            focus: { border: `2px solid ${token("--color-focus")}`, outline: "none" },
            invalid: { border: `1px solid ${token("--color-accent-red")}` },
            container: { background: token("--color-bg-field") },
            label: {
              color: token("--color-text-secondary"),
              "font-family": computed.fontFamily,
              "font-size": "14px",
              "font-weight": "500",
            },
          },
        });
        if (cancelled) {
          container.querySelectorAll("[data-hosted-field]").forEach((el) => el.replaceChildren());
          return;
        }
        instance.current = card;
        setReady(true);
        setError(null);
      } catch {
        if (!cancelled) {
          setReady(false);
          setError("No pudimos cargar el formulario seguro. Reintenta o contacta a la escuela.");
        }
      }
    });
    return () => {
      cancelled = true;
      mounted.current = false;
      instance.current = null;
      container?.querySelectorAll("[data-hosted-field]").forEach((el) => el.replaceChildren());
    };
  }, [prefix, config.publicKey, config.inTest, payment.totalCentavos, retry]);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!instance.current || busy || disabled) return;
    setBusy(true);
    setError(null);
    try {
      const { token } = await instance.current.requestToken();
      if (mounted.current) {
        // Sin diferido se conserva la llamada de un solo argumento.
        if (card.current) await onToken(token, card.current);
        else await onToken(token);
      }
    } catch {
      if (mounted.current)
        setError(
          "Revisa los campos y completa la validación de tu banco. Si ya intentaste pagar, consulta el estado antes de repetir.",
        );
    } finally {
      if (mounted.current) setBusy(false);
    }
  }
  return (
    <form onSubmit={(e) => void submit(e)} className="mt-5 grid gap-4" ref={root}>
      <p className="text-sm text-text-secondary">Campos seguros de Kushki.</p>
      <div id={`${prefix}-name`} data-hosted-field className="min-h-20" />
      <div id={`${prefix}-number`} data-hosted-field className="min-h-20" />
      <div className="grid gap-4 sm:grid-cols-2">
        <div id={`${prefix}-expiry`} data-hosted-field className="min-h-20" />
        <div id={`${prefix}-cvv`} data-hosted-field className="min-h-20" />
      </div>
      <DeferredSelector
        disabled={disabled || busy}
        onChange={(value) => {
          card.current = value;
        }}
      />
      {!ready && !error ? <p role="status">Cargando formulario seguro…</p> : null}
      {error ? (
        <div>
          <p role="alert">{error}</p>
          {!ready ? (
            <Button
              type="button"
              variant="secondary"
              className="mt-3"
              onClick={() => {
                setReady(false);
                setError(null);
                setRetry((v) => v + 1);
              }}
            >
              Reintentar carga
            </Button>
          ) : null}
        </div>
      ) : null}
      <Button type="submit" disabled={!ready || disabled || busy} isLoading={busy}>
        Confirmar pago con tarjeta
      </Button>
    </form>
  );
}
