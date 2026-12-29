import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState, type FormEvent } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { DateField, type DateFieldProps } from "@/components/ui/date/DateField";

function Field({
  initial = "",
  onValue = () => {},
  ...props
}: Partial<DateFieldProps> & { initial?: string; onValue?: (value: string) => void }) {
  const [value, setValue] = useState(initial);
  return (
    <DateField
      label="Fecha"
      {...props}
      value={value}
      onChange={(next) => {
        setValue(next);
        onValue(next);
      }}
    />
  );
}

const input = () => screen.getByLabelText("Fecha");

afterEach(() => vi.useRealTimers());

describe("DateField", () => {
  it("muestra dd/mm/aaaa sin correr el día y entrega AAAA-MM-DD", async () => {
    const user = userEvent.setup();
    const onValue = vi.fn();
    render(<Field initial="2026-01-01" onValue={onValue} />);
    expect(input()).toHaveValue("01/01/2026");
    await user.clear(input());
    await user.type(input(), "31122026");
    expect(input()).toHaveValue("31/12/2026");
    expect(onValue).toHaveBeenLastCalledWith("2026-12-31");
  });

  it("acepta AAAA-MM-DD pegado", async () => {
    const user = userEvent.setup();
    const onValue = vi.fn();
    render(<Field onValue={onValue} />);
    await user.click(input());
    await user.paste("2026-03-09");
    expect(onValue).toHaveBeenLastCalledWith("2026-03-09");
    expect(input()).toHaveValue("09/03/2026");
  });

  it("no emite una fecha bloqueada, dice el motivo y detiene el envío del formulario", async () => {
    const user = userEvent.setup();
    const onValue = vi.fn();
    const onSubmit = vi.fn((event: FormEvent) => event.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <Field initial="2026-03-10" max="2026-03-15" onValue={onValue} />
        <button type="submit">Enviar</button>
      </form>,
    );
    await user.clear(input());
    await user.type(input(), "16/03/2026");
    expect(onValue).not.toHaveBeenCalledWith("2026-03-16");
    expect(onValue).toHaveBeenLastCalledWith("");
    expect(input()).toHaveValue("16/03/2026");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "No se permiten fechas posteriores al 15 mar 2026.",
    );
    await user.click(screen.getByRole("button", { name: "Enviar" }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(input()).toHaveFocus();

    await user.clear(input());
    await user.type(input(), "15/03/2026");
    await user.click(screen.getByRole("button", { name: "Enviar" }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it("usa el motivo propio de rechazo", async () => {
    const user = userEvent.setup();
    render(<Field reject={() => "Ese día no hay clases."} />);
    await user.type(input(), "10/03/2026");
    expect(screen.getByRole("alert")).toHaveTextContent("Ese día no hay clases.");
  });

  it.each(["10/03", "31/02/2026"])(
    "al salir con «%s» avisa que no es una fecha válida",
    async (text) => {
      const user = userEvent.setup();
      const onValue = vi.fn();
      render(<Field onValue={onValue} />);
      await user.type(input(), text);
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
      await user.tab();
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Escribe una fecha válida en formato dd/mm/aaaa.",
      );
      expect(input()).toHaveValue(text);
      expect(input()).toHaveAttribute("aria-invalid", "true");
      expect(onValue).not.toHaveBeenCalled();
    },
  );

  it("Limpiar borra el valor, el texto rechazado y el motivo", async () => {
    const user = userEvent.setup();
    const onValue = vi.fn();
    render(<Field initial="2026-03-10" max="2026-03-15" onValue={onValue} />);
    await user.click(screen.getByRole("button", { name: "Limpiar: Fecha" }));
    expect(onValue).toHaveBeenLastCalledWith("");
    expect(input()).toHaveValue("");
    expect(screen.queryByRole("button", { name: "Limpiar: Fecha" })).not.toBeInTheDocument();

    await user.type(input(), "20/03/2026");
    await user.click(screen.getByRole("button", { name: "Limpiar: Fecha" }));
    expect(input()).toHaveValue("");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("el calendario no destaca hoy, marca la elegida y entrega el día pulsado", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-03-12T17:00:00Z"));
    const user = userEvent.setup();
    const onValue = vi.fn();
    render(<Field initial="2026-03-10" onValue={onValue} />);
    await user.click(screen.getByRole("button", { name: "Abrir calendario: Fecha" }));
    const dialog = screen.getByLabelText("Calendario: Fecha");
    const day = (number: number) =>
      within(dialog).getByLabelText(new RegExp(`\\b${number} de marzo`));

    expect(day(10).closest("td")!.className).toMatch(/edge/);
    const today = day(12);
    expect(today.closest("td")).not.toHaveAttribute("data-today");
    expect(today).not.toHaveAccessibleName(/hoy|today/i);
    expect(today.closest("td")!.className).toBe(day(13).closest("td")!.className);

    await user.click(day(13));
    expect(onValue).toHaveBeenLastCalledWith("2026-03-13");
    expect(input()).toHaveValue("13/03/2026");
    expect(screen.queryByRole("dialog", { hidden: true })).not.toBeInTheDocument();
  });
});
