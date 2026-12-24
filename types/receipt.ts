export interface Receipt {
  id: string;
  numero: string;
  montoCentavos: number;
  moneda: "USD";
  concepto: string;
  metodo: "simulado" | "manual" | "kushki";
  fecha: string;
}
