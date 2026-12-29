"use client";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { useMounted } from "@/hooks/useMounted";
import { studentPaymentApi, paymentError } from "@/lib/api/studentPayment";
import type { CardTerms, DeferredOption } from "@/types/installments";

interface Choice {
  key: string;
  label: string;
  diferido: CardTerms["diferido"];
}

function choices(options: DeferredOption[]): Choice[] {
  return options.flatMap((option) =>
    option.meses.flatMap((meses) =>
      [0, ...option.gracia.filter((g) => g > 0)].map((gracia) => ({
        key: `${option.tipo}-${meses}-${gracia}`,
        label: `${meses} meses · ${option.nombre}${gracia ? ` · ${gracia} de gracia` : ""}`,
        diferido: { tipo: option.tipo, meses, gracia },
      })),
    ),
  );
}

// Solo lista lo que Kushki devuelve para esos dígitos; el servidor lo vuelve a validar.
export function DeferredSelector({
  disabled,
  onChange,
}: {
  disabled: boolean;
  onChange: (card: CardTerms | undefined) => void;
}) {
  const [bin, setBin] = useState("");
  const [list, setList] = useState<Choice[] | null>(null);
  const [selected, setSelected] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mounted = useMounted();
  async function search() {
    setBusy(true);
    setError(null);
    try {
      const { opciones } = await studentPaymentApi.deferred(bin);
      if (mounted()) setList(choices(opciones));
    } catch (e) {
      if (mounted()) setError(paymentError(e));
    } finally {
      if (mounted()) setBusy(false);
    }
  }
  return (
    <fieldset className="grid gap-3 rounded-sm border border-border p-3">
      <legend className="px-1 text-sm font-semibold">
        Pagar en varios meses (solo tarjeta de crédito)
      </legend>
      <div className="flex flex-wrap items-end gap-3">
        <Input
          label="Primeros 6 dígitos de la tarjeta"
          inputMode="numeric"
          autoComplete="off"
          maxLength={6}
          value={bin}
          disabled={disabled || busy}
          onChange={(e) => {
            setBin(e.target.value.replace(/\D/g, "").slice(0, 6));
            setList(null);
            setSelected("");
            onChange(undefined);
          }}
        />
        <Button
          type="button"
          variant="secondary"
          isLoading={busy}
          disabled={disabled || bin.length !== 6}
          onClick={() => void search()}
        >
          Ver opciones
        </Button>
      </div>
      {list?.length ? (
        <Select
          label="Forma de pago"
          value={selected}
          disabled={disabled}
          onChange={(e) => {
            setSelected(e.target.value);
            const choice = list.find((c) => c.key === e.target.value);
            onChange(choice ? { bin, diferido: choice.diferido } : undefined);
          }}
        >
          <option value="">Un solo pago</option>
          {list.map((c) => (
            <option key={c.key} value={c.key}>
              {c.label}
            </option>
          ))}
        </Select>
      ) : null}
      {list && !list.length ? (
        <p role="status" className="text-sm">
          Esta tarjeta no tiene opciones de diferido. Se cobrará en un solo pago.
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
