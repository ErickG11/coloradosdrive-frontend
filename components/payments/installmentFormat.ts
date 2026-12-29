export { shortDate as dueDate } from "@/lib/utils/shortDate";

export const INSTALLMENT_LABEL = {
  pagada: "Pagada",
  vencida: "Vencida",
  pendiente: "Pendiente",
} as const;

// El estado se lee en el texto; el color solo acompaña.
export const INSTALLMENT_TONE = {
  pagada: "success",
  vencida: "error",
  pendiente: "warning",
} as const;

export const PAYMENT_LABEL = {
  aprobado: "Confirmado",
  pendiente: "Pendiente",
  rechazado: "No completado",
  revision: "En revisión",
} as const;
