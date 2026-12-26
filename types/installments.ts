import type { StudentPayment } from "./studentPayment";

export interface Installment {
  id: string;
  numero: number;
  montoCentavos: number;
  abonadoCentavos: number;
  pendienteCentavos: number;
  vence: string;
  estado: "pagada" | "vencida" | "pendiente";
}
export interface InstallmentAccount {
  enrollmentId: string;
  tipo: "A" | "B" | null;
  totalCentavos: number | null;
  abonadoCentavos: number;
  saldoCentavos: number | null;
  cronogramaVigente: boolean;
  recargoCentavos: number;
  ivaTarifa: number;
  cuotas: Installment[];
  pagos: {
    id: string;
    fecha: string;
    totalCentavos: number;
    estado: StudentPayment["estado"];
    proveedor: StudentPayment["proveedor"];
    diferidoMeses: number | null;
  }[];
}
export interface DeferredOption {
  tipo: string;
  nombre: string;
  meses: number[];
  gracia: number[];
}
export interface CardTerms {
  bin: string;
  diferido: { tipo: string; meses: number; gracia: number };
}
