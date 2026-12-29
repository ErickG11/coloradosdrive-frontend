"use client";
import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useRef,
  useState,
  type InputHTMLAttributes,
} from "react";
import { useValidationMessages } from "@/hooks/useValidationMessages";
import { cn } from "@/lib/utils/cn";
import { CalendarPopover } from "./CalendarPopover";
import { blockedReason, maskTyped, parseTyped, toDisplay, type DateLimits } from "./dateValue";

export interface DateFieldProps
  extends
    Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "min" | "max" | "type">,
    DateLimits {
  label: string;
  /** «AAAA-MM-DD» o vacío. */
  value: string;
  onChange: (value: string) => void;
  error?: string;
  /** Texto de ayuda permanente (p. ej. el límite de edad). */
  hint?: string;
  rangeStart?: string;
  rangeEnd?: string;
}

export const DateField = forwardRef<HTMLInputElement, DateFieldProps>(function DateField(
  {
    label,
    value,
    onChange,
    error,
    hint,
    min,
    max,
    reject,
    rangeStart,
    rangeEnd,
    id,
    name,
    disabled,
    readOnly,
    className,
    onBlur,
    onInvalid,
    onInput,
    "aria-describedby": describedBy,
    ...props
  },
  ref,
) {
  const generated = useId();
  const inputId = id ?? generated;
  const [draft, setDraft] = useState<string | null>(null);
  const [refusal, setRefusal] = useState<string | null>(null);
  const [seen, setSeen] = useState(value);
  // Un valor nuevo desde fuera (reinicio, carga) descarta lo que quedara escrito.
  if (value !== seen) {
    setSeen(value);
    setDraft(null);
    setRefusal(null);
  }
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const validation = useValidationMessages<HTMLInputElement>({ onInvalid, onInput });
  const limits = { min, max, reject };
  const message = refusal ?? error;
  const input = useRef<HTMLInputElement>(null);
  useImperativeHandle(ref, () => input.current!);
  // Con una fecha rechazada a la vista no se envía el formulario: el valor está vacío y
  // en un campo opcional se perdería sin que nadie lo note.
  useEffect(() => {
    const element = input.current;
    const form = element?.form;
    if (!element || !form || !refusal) return;
    const stop = (event: Event) => {
      event.preventDefault();
      event.stopPropagation();
      // Con varios rechazados, el foco va al primero en el orden de la pantalla.
      form.querySelector<HTMLInputElement>("input[data-refused]")?.focus();
    };
    form.addEventListener("submit", stop);
    return () => form.removeEventListener("submit", stop);
  }, [refusal]);
  // Si cambian los límites (p. ej. se corrige el otro extremo), lo escrito se vuelve a juzgar.
  // Solo al cambiar los límites; no se usa useEffectEvent porque se queda con
  // valores viejos dentro de forwardRef.
  useEffect(() => {
    const parsed = refusal && draft ? parseTyped(draft) : null;
    if (parsed && !blockedReason(parsed, { min, max, reject })) commit(parsed);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [min, max]);
  const described = [describedBy, hint && `${inputId}-hint`, message && `${inputId}-error`]
    .filter(Boolean)
    .join(" ");
  const close = useCallback(() => {
    setOpen(false);
    trigger.current?.focus();
  }, []);

  function commit(next: string) {
    setDraft(null);
    setRefusal(null);
    if (next !== value) onChange(next);
  }
  /** La fecha no se acepta: el texto queda a la vista y el valor, vacío. */
  function refuse(text: string, reason: string) {
    setDraft(text);
    setRefusal(reason);
    setSeen("");
    if (value !== "") onChange("");
  }
  function type(text: string) {
    const masked = maskTyped(text);
    setDraft(masked);
    setRefusal(null);
    if (!masked) return commit("");
    const parsed = parseTyped(masked);
    if (!parsed) return;
    const reason = blockedReason(parsed, limits);
    if (reason) refuse(masked, reason);
    else commit(parsed);
  }

  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={inputId} className="text-sm font-medium text-text-secondary">
        {label}
      </label>
      <div ref={anchor} className="flex min-w-0 items-center gap-1">
        <input
          {...props}
          ref={input}
          id={inputId}
          name={name}
          type="text"
          inputMode="numeric"
          autoComplete={props.autoComplete ?? "off"}
          placeholder="dd/mm/aaaa"
          disabled={disabled}
          readOnly={readOnly}
          value={draft ?? toDisplay(value)}
          aria-invalid={Boolean(message)}
          data-refused={refusal ? "" : undefined}
          aria-describedby={described || undefined}
          onChange={(event) => type(event.target.value)}
          onBlur={(event) => {
            if (draft && !refusal) {
              if (parseTyped(draft)) setDraft(null);
              else refuse(draft, "Escribe una fecha válida en formato dd/mm/aaaa.");
            }
            onBlur?.(event);
          }}
          onInvalid={validation.onInvalid}
          onInput={validation.onInput}
          className={cn(
            "h-11 min-w-0 flex-1 rounded-sm border border-border-strong bg-bg-field px-3 text-sm tabular-nums text-text-primary placeholder:text-text-disabled focus-visible:border-focus disabled:opacity-60",
            message && "border-accent-red",
            className,
          )}
        />
        <button
          ref={trigger}
          type="button"
          aria-label={`Abrir calendario: ${label}`}
          aria-haspopup="dialog"
          aria-expanded={open}
          disabled={disabled || readOnly}
          onClick={() => setOpen((v) => !v)}
          className="grid h-11 w-11 shrink-0 place-items-center rounded-sm border border-border-strong bg-bg-field disabled:opacity-60"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none">
            <path
              d="M4 5h16v16H4zM8 3v4m8-4v4M4 10h16"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </svg>
        </button>
        {(value || draft) && !disabled && !readOnly ? (
          <button
            type="button"
            aria-label={`Limpiar: ${label}`}
            onClick={() => commit("")}
            className="h-11 shrink-0 rounded-sm px-2 text-xs font-semibold text-text-secondary underline"
          >
            Limpiar
          </button>
        ) : null}
      </div>
      {hint ? (
        <p id={`${inputId}-hint`} className="text-xs text-text-secondary">
          {hint}
        </p>
      ) : null}
      {message ? (
        <p id={`${inputId}-error`} role="alert" className="text-sm text-accent-red">
          {message}
        </p>
      ) : null}
      {open ? (
        <CalendarPopover
          anchor={anchor}
          label={label}
          value={value}
          min={min}
          max={max}
          blocked={(day) => blockedReason(day, limits) !== null}
          rangeStart={rangeStart}
          rangeEnd={rangeEnd}
          onPick={(day) => {
            commit(day);
            close();
          }}
          onClose={close}
        />
      ) : null}
    </div>
  );
});
