import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AdminInstallments } from "@/components/payments/AdminInstallments";
import { DeferredSelector } from "@/components/payments/DeferredSelector";
import { StudentInstallments } from "@/components/payments/StudentInstallments";
import { adminInstallmentApi, studentPaymentApi } from "@/lib/api/studentPayment";
import type { InstallmentAccount } from "@/types/installments";

const account: InstallmentAccount = {
  enrollmentId: "m1",
  tipo: "B",
  totalCentavos: 30000,
  abonadoCentavos: 10000,
  saldoCentavos: 20000,
  cronogramaVigente: true,
  recargoCentavos: 0,
  ivaTarifa: 0,
  cuotas: [
    {
      id: "c1",
      numero: 1,
      montoCentavos: 20000,
      abonadoCentavos: 0,
      pendienteCentavos: 20000,
      vence: "2035-01-31",
      estado: "pendiente",
    },
  ],
  pagos: [],
};

beforeEach(() => vi.restoreAllMocks());

describe("cuotas", () => {
  it("el administrador solo puede guardar un cronograma que sume el saldo", async () => {
    vi.spyOn(adminInstallmentApi, "list").mockResolvedValue({ matriculas: [account] });
    const define = vi.spyOn(adminInstallmentApi, "define").mockResolvedValue(undefined);
    render(<AdminInstallments studentId="s1" />);
    const amount = await screen.findByLabelText("Monto de la cuota nueva 1");
    const save = screen.getByRole("button", { name: "Guardar cronograma" });
    await userEvent.clear(amount);
    await userEvent.type(amount, "150");
    expect(save).toBeDisabled();
    await userEvent.clear(amount);
    await userEvent.type(amount, "200");
    await userEvent.click(save);
    expect(define).toHaveBeenCalledWith("m1", [{ montoCentavos: 20000, vence: "2035-01-31" }]);
  });

  it.each(["resuelve", "falla"])(
    "no actualiza estado si la consulta %s después de desmontar",
    async (outcome) => {
      let finish = () => {};
      vi.spyOn(adminInstallmentApi, "list").mockReturnValue(
        new Promise((resolve, reject) => {
          finish = () =>
            outcome === "resuelve" ? resolve({ matriculas: [account] }) : reject(new Error("red"));
        }),
      );
      const rejections = vi.fn();
      process.on("unhandledRejection", rejections);
      const view = render(<AdminInstallments studentId="s1" />);
      view.unmount();
      // Como en CI: el entorno ya no existe cuando llega la respuesta.
      vi.stubGlobal("window", undefined);
      try {
        finish();
        await new Promise((done) => setTimeout(done, 20));
      } finally {
        vi.unstubAllGlobals();
        process.off("unhandledRejection", rejections);
      }
      expect(rejections).not.toHaveBeenCalled();
    },
  );

  it("el alumno elige una cuota y la inicia sin marcarla pagada", async () => {
    vi.spyOn(studentPaymentApi, "installments").mockResolvedValue({ matriculas: [account] });
    vi.spyOn(studentPaymentApi, "config").mockResolvedValue({
      proveedor: "kushki",
      publicKey: null,
      inTest: true,
    });
    const pay = vi.spyOn(studentPaymentApi, "payInstallment").mockResolvedValue({
      id: "p1",
      reservationId: null,
      enrollmentId: "m1",
      proveedor: "kushki",
      estado: "pendiente",
      subtotalCentavos: 20000,
      recargoCentavos: 0,
      ivaCentavos: 0,
      totalCentavos: 20000,
      moneda: "USD",
      createdAt: "",
      confirmedAt: null,
      serverNow: "",
      requiereRevision: false,
      puedeCobrar: true,
    });
    render(<StudentInstallments />);
    await userEvent.click(await screen.findByRole("button", { name: /^Pagar/ }));
    expect(pay).toHaveBeenCalledWith("c1", expect.any(String));
    expect(await screen.findByText(/Pendiente de confirmación/)).toBeInTheDocument();
    expect(screen.getByText(/IVA 0%/)).toBeInTheDocument();
  });

  it("el diferido ofrece solo lo que devuelve Kushki y entrega la elección", async () => {
    vi.spyOn(studentPaymentApi, "deferred").mockResolvedValue({
      opciones: [{ tipo: "003", nombre: "Sin intereses", meses: [3], gracia: [] }],
    });
    const change = vi.fn();
    render(<DeferredSelector disabled={false} onChange={change} />);
    await userEvent.type(screen.getByLabelText("Primeros 6 dígitos de la tarjeta"), "411111");
    await userEvent.click(screen.getByRole("button", { name: "Ver opciones" }));
    await userEvent.selectOptions(await screen.findByLabelText("Forma de pago"), "003-3-0");
    expect(change).toHaveBeenLastCalledWith({
      bin: "411111",
      diferido: { tipo: "003", meses: 3, gracia: 0 },
    });
  });
});
