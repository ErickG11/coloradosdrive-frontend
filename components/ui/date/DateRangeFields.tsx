"use client";
import { DateField } from "./DateField";
import { addDays } from "./dateValue";

interface Side {
  label: string;
  value: string;
  onChange: (value: string) => void;
  id?: string;
  name?: string;
  error?: string;
  required?: boolean;
  disabled?: boolean;
  min?: string;
  max?: string;
  className?: string;
}

const later = (a?: string, b?: string) => (a && b ? (a > b ? a : b) : (a ?? b));
const earlier = (a?: string, b?: string) => (a && b ? (a < b ? a : b) : (a ?? b));

/**
 * Inicio y fin que se bloquean entre sí; ambos calendarios marcan el rango.
 * `maxDays` cuenta los dos extremos.
 */
export function DateRangeFields({
  start,
  end,
  maxDays,
}: {
  start: Side;
  end: Side;
  maxDays?: number;
}) {
  const span = maxDays ? maxDays - 1 : null;
  const range = { rangeStart: start.value, rangeEnd: end.value };
  return (
    <>
      <DateField
        {...start}
        {...range}
        min={later(start.min, span !== null && end.value ? addDays(end.value, -span) : undefined)}
        max={earlier(start.max, end.value || undefined)}
      />
      <DateField
        {...end}
        {...range}
        min={later(end.min, start.value || undefined)}
        max={earlier(
          end.max,
          span !== null && start.value ? addDays(start.value, span) : undefined,
        )}
      />
    </>
  );
}
