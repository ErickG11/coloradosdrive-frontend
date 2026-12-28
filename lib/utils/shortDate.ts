import { SCHOOL_TIME_ZONE } from "@/lib/utils/schoolTime";

// Fecha corta de la escuela: «28 dic 2026».
const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const dayInSchool = new Intl.DateTimeFormat("en-CA", { timeZone: SCHOOL_TIME_ZONE });

/** Admite «AAAA-MM-DD» (día civil, sin zona) o un instante ISO (se lee en Guayaquil). */
export function shortDate(value: string): string {
  const civil = /^\d{4}-\d{2}-\d{2}$/.test(value);
  const instant = civil ? null : new Date(value);
  if (instant && Number.isNaN(instant.getTime())) return value;
  const [year, month, day] = (instant ? dayInSchool.format(instant) : value).split("-").map(Number);
  return `${day} ${MONTHS[month - 1]} ${year}`;
}
