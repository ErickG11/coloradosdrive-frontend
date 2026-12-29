import { shortDate } from "@/lib/utils/shortDate";

// Las fechas viajan siempre como «AAAA-MM-DD» (día civil): se comparan como texto
// y solo se convierten a Date local para pintar el calendario, sin desfases.
export function isDateKey(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const date = toDate(value);
  return dateKey(date) === value;
}

export function toDate(value: string): Date {
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(2000, month - 1, day);
  date.setFullYear(year);
  return date;
}

export function dateKey(date: Date): string {
  const pad = (n: number, size = 2) => String(n).padStart(size, "0");
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function addDays(value: string, days: number): string {
  const date = toDate(value);
  date.setDate(date.getDate() + days);
  return dateKey(date);
}

export const toDisplay = (value: string): string =>
  isDateKey(value) ? value.split("-").reverse().join("/") : value;

/** Admite dd/mm/aaaa (y AAAA-MM-DD al pegar). Devuelve null si está incompleta o no existe. */
export function parseTyped(text: string): string | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text);
  const key = match ? `${match[3]}-${match[2]}-${match[1]}` : text;
  return isDateKey(key) && key >= "1000" ? key : null;
}

export function maskTyped(text: string): string {
  if (/^\d{4}-/.test(text)) return text.slice(0, 10);
  const parts = text.replace(/[^\d/]/g, "");
  if (parts.includes("/") && parts.length > 2) {
    const digits = parts.replace(/\D/g, "");
    return [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4, 8)].filter(Boolean).join("/");
  }
  if (parts.length > 2)
    return [parts.slice(0, 2), parts.slice(2, 4), parts.slice(4, 8)].filter(Boolean).join("/");
  return parts;
}

export interface DateLimits {
  min?: string;
  max?: string;
  /** Motivo propio de rechazo; null si la fecha se acepta. */
  reject?: (value: string) => string | null;
}

export function blockedReason(value: string, { min, max, reject }: DateLimits): string | null {
  const own = reject?.(value);
  if (own) return own;
  if (min && value < min) return `No se permiten fechas anteriores al ${shortDate(min)}.`;
  if (max && value > max) return `No se permiten fechas posteriores al ${shortDate(max)}.`;
  return null;
}
