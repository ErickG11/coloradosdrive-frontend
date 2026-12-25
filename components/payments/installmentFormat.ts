export const dueDate = (value: string): string => value.split("-").reverse().join("/");

export const INSTALLMENT_LABEL = {
  pagada: "Pagada",
  vencida: "Vencida",
  pendiente: "Pendiente",
} as const;

export const PAYMENT_LABEL = {
  aprobado: "Confirmado",
  pendiente: "Pendiente",
  rechazado: "No completado",
  revision: "En revisión",
} as const;
