import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PaymentSummary } from "@/components/payments/PaymentSummary";
import { TestSimulator } from "@/components/payments/TestSimulator";
import { paymentMoney } from "@/lib/api/studentPayment";
import { shortDate } from "@/lib/utils/shortDate";

afterEach(() => vi.unstubAllEnvs());

describe("pantallas de pago", () => {
  it("usa el mismo formato de dinero que el resto del sistema", () => {
    expect(paymentMoney(100000)).toBe("$1,000.00");
  });

  it("escribe las fechas cortas sin desfase de un día", () => {
    expect(shortDate("2026-12-28")).toBe("28 dic 2026");
    // 03:00 UTC todavía es el día anterior en Guayaquil.
    expect(shortDate("2027-01-01T03:00:00Z")).toBe("31 dic 2026");
  });

  it("el resumen muestra el desglose y el total", () => {
    render(
      <PaymentSummary
        title="Curso Tipo B"
        vatRate={0}
        amount={{
          subtotalCentavos: 15000,
          recargoCentavos: 0,
          ivaCentavos: 0,
          totalCentavos: 15000,
          moneda: "USD",
        }}
      />,
    );
    expect(screen.getByText("Total a pagar").nextSibling).toHaveTextContent("$150.00");
  });

  it("el simulador va plegado y marcado, y no existe en producción", () => {
    const view = render(<TestSimulator busy={false} onResolve={vi.fn()} />);
    expect(screen.getByText("Solo pruebas").closest("details")).not.toHaveAttribute("open");
    view.unmount();
    vi.stubEnv("NODE_ENV", "production");
    render(<TestSimulator busy={false} onResolve={vi.fn()} />);
    expect(screen.queryByText("Solo pruebas")).not.toBeInTheDocument();
  });
});
