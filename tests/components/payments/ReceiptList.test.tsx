import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ReceiptList } from "@/components/payments/ReceiptList";

const mocks = vi.hoisted(() => ({
  useFetch: vi.fn(),
  download: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
}));
vi.mock("@/hooks/useFetch", () => ({ useFetch: mocks.useFetch }));
vi.mock("@/lib/api/receipts", () => ({ downloadReceipt: mocks.download }));
vi.mock("@/components/ui/Toast", () => ({
  useToast: () => ({ success: mocks.success, error: mocks.error }),
}));

const receipt = {
  id: "r1",
  numero: "CP-000007",
  montoCentavos: 18050,
  moneda: "USD",
  concepto: "Pago de matrícula",
  metodo: "manual",
  fecha: "2026-12-24T15:00:00Z",
};
const state = (data: unknown, error: string | null = null) =>
  mocks.useFetch.mockReturnValue({ data, error, isLoading: false, refetch: vi.fn() });

describe("Comprobantes de pago", () => {
  beforeEach(() => vi.clearAllMocks());

  it("el alumno consulta solo su ruta y descarga el PDF", async () => {
    state([receipt]);
    render(<ReceiptList />);
    expect(mocks.useFetch).toHaveBeenCalledWith("/estudiantes/comprobantes");
    expect(screen.getByText("$180.50")).toBeInTheDocument();
    expect(screen.getByText("24 dic 2026 · Efectivo · CP-000007")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Descargar comprobante CP-000007" }));
    await waitFor(() => expect(mocks.download).toHaveBeenCalledWith("r1", "CP-000007", false));
  });

  it("el administrador consulta los del alumno de la ficha", async () => {
    state([receipt]);
    render(<ReceiptList studentId="a1" />);
    expect(mocks.useFetch).toHaveBeenCalledWith("/admin/comprobantes/alumnos/a1");
    await userEvent.click(screen.getByRole("button", { name: /Descargar comprobante/ }));
    await waitFor(() => expect(mocks.download).toHaveBeenCalledWith("r1", "CP-000007", true));
  });

  it("muestra el estado vacío y el error con reintento", () => {
    state([]);
    const view = render(<ReceiptList />);
    expect(screen.getByText("Todavía no hay comprobantes de pago.")).toBeInTheDocument();
    view.unmount();
    state(null, "Servidor no disponible");
    render(<ReceiptList />);
    expect(screen.getByRole("alert")).toHaveTextContent("Servidor no disponible");
    expect(screen.getByRole("button", { name: "Reintentar" })).toBeInTheDocument();
  });
});
