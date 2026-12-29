"use client";
import { useEffect, useId, useRef, useState } from "react";
import { DateField } from "./DateField";

/** Valor «AAAA-MM-DDTHH:mm» en hora de Ecuador; vacío mientras falte una de las dos partes. */
export function DateTimeField({
  label,
  value,
  onChange,
  min,
  max,
  disabled,
  required,
  name,
  rangeStart,
  rangeEnd,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  min?: string;
  max?: string;
  disabled?: boolean;
  required?: boolean;
  name?: string;
  rangeStart?: string;
  rangeEnd?: string;
}) {
  const timeId = useId();
  const [parts, setParts] = useState({ from: value, date: "", time: "" });
  const [refusal, setRefusal] = useState<string | null>(null);
  // El valor externo manda; lo escrito a medias se conserva mientras no cambie.
  const synced =
    value !== parts.from && value
      ? { from: value, date: value.slice(0, 10), time: value.slice(11, 16) }
      : value !== parts.from
        ? { from: value, date: "", time: "" }
        : parts;
  const date = synced.date || (value ? value.slice(0, 10) : "");
  const time = synced.time || (value ? value.slice(11, 16) : "");
  const minTime = min && date === min.slice(0, 10) ? min.slice(11, 16) : undefined;
  const maxTime = max && date === max.slice(0, 10) ? max.slice(11, 16) : undefined;

  const timeInput = useRef<HTMLInputElement>(null);
  const refused = Boolean(refusal) && !time && !disabled;
  // Igual que DateField: con una hora rechazada el valor está vacío y no se envía.
  useEffect(() => {
    const form = timeInput.current?.form;
    if (!form || !refused) return;
    const stop = (event: Event) => {
      event.preventDefault();
      event.stopPropagation();
      form.querySelector<HTMLInputElement>("input[data-refused]")?.focus();
    };
    form.addEventListener("submit", stop);
    return () => form.removeEventListener("submit", stop);
  }, [refused]);

  function update(nextDate: string, nextTime: string) {
    const complete = nextDate && nextTime ? `${nextDate}T${nextTime}` : "";
    setParts({ from: complete, date: nextDate, time: nextTime });
    setRefusal(null);
    if (complete !== value) onChange(complete);
  }
  function checkTime() {
    if (!time) return;
    if ((minTime && time < minTime) || (maxTime && time > maxTime)) {
      update(date, "");
      setRefusal(
        minTime && time < minTime
          ? `Ese día la hora debe ser ${minTime} o posterior.`
          : `Ese día la hora debe ser ${maxTime} o anterior.`,
      );
    }
  }

  return (
    <div className="grid min-w-0 gap-2">
      <DateField
        label={label}
        name={name}
        value={date}
        min={min?.slice(0, 10)}
        max={max?.slice(0, 10)}
        disabled={disabled}
        required={required}
        rangeStart={rangeStart?.slice(0, 10)}
        rangeEnd={rangeEnd?.slice(0, 10)}
        onChange={(next) => update(next, next ? time : "")}
      />
      <div className="flex min-w-0 flex-col gap-1">
        <label htmlFor={timeId} className="text-sm font-medium text-text-secondary">
          Hora: {label}
        </label>
        <input
          ref={timeInput}
          data-refused={refused ? "" : undefined}
          id={timeId}
          type="time"
          value={time}
          min={minTime}
          max={maxTime}
          disabled={disabled}
          required={required}
          onChange={(event) => update(date, event.target.value)}
          onBlur={checkTime}
          className="h-11 w-full rounded-sm border border-border-strong bg-bg-field px-3 text-sm disabled:opacity-60"
        />
        {refusal ? (
          <p role="alert" className="text-sm text-accent-red">
            {refusal}
          </p>
        ) : null}
      </div>
    </div>
  );
}
