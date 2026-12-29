import { Button } from "@/components/ui/Button";

// Nunca en producción. La única excepción es el modo demostración explícito,
// el mismo que exige el servidor para aceptar el proveedor simulado.
export const simulatorAvailable = (): boolean =>
  process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_DEMO_MODE === "true";

export function TestSimulator({
  busy,
  onResolve,
}: {
  busy: boolean;
  onResolve: (result: "aprobado" | "rechazado" | "pendiente") => void;
}) {
  if (!simulatorAvailable()) return null;
  return (
    <details className="mt-4 rounded-sm border border-dashed border-border-strong px-4">
      <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold">Solo pruebas</summary>
      <p className="text-sm text-text-secondary">
        Elige un resultado para probar el flujo. No se cobra dinero ni se usa una tarjeta.
      </p>
      <div className="flex flex-wrap gap-3 py-4">
        <Button disabled={busy} variant="secondary" onClick={() => onResolve("aprobado")}>
          Aprobar (simulado)
        </Button>
        <Button disabled={busy} variant="secondary" onClick={() => onResolve("rechazado")}>
          Rechazar (simulado)
        </Button>
        <Button disabled={busy} variant="secondary" onClick={() => onResolve("pendiente")}>
          Dejar pendiente
        </Button>
      </div>
    </details>
  );
}
