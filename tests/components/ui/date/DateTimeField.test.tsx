import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState, type FormEvent } from "react";
import { describe, expect, it, vi } from "vitest";

import { DateTimeField } from "@/components/ui/date/DateTimeField";

function Field({
  initial = "",
  min,
  max,
  onValue = () => {},
}: {
  initial?: string;
  min?: string;
  max?: string;
  onValue?: (value: string) => void;
}) {
  const [value, setValue] = useState(initial);
  return (
    <DateTimeField
      label="Apertura"
      value={value}
      min={min}
      max={max}
      onChange={(next) => {
        setValue(next);
        onValue(next);
      }}
    />
  );
}

const date = () => screen.getByLabelText("Apertura");
const time = () => screen.getByLabelText("Hora: Apertura");

function writeTime(value: string) {
  fireEvent.change(time(), { target: { value } });
  fireEvent.blur(time());
}

describe("DateTimeField", () => {
  it("muestra el valor separado y solo emite con fecha y hora completas", () => {
    const onValue = vi.fn();
    render(<Field onValue={onValue} />);
    fireEvent.change(date(), { target: { value: "01/01/2026" } });
    expect(onValue).not.toHaveBeenCalled();
    writeTime("00:00");
    expect(onValue).toHaveBeenLastCalledWith("2026-01-01T00:00");
    expect(date()).toHaveValue("01/01/2026");
    expect(time()).toHaveValue("00:00");
  });

  it.each([
    ["08:59", "Ese día la hora debe ser 09:00 o posterior."],
    ["17:01", "Ese día la hora debe ser 17:00 o anterior."],
  ])("el mismo día del límite rechaza las %s", (hour, reason) => {
    const onValue = vi.fn();
    render(
      <Field
        initial="2026-03-10T12:00"
        min="2026-03-10T09:00"
        max="2026-03-10T17:00"
        onValue={onValue}
      />,
    );
    writeTime(hour);
    expect(screen.getByRole("alert")).toHaveTextContent(reason);
    expect(time()).toHaveValue("");
    expect(date()).toHaveValue("10/03/2026");
    expect(onValue).toHaveBeenLastCalledWith("");
  });

  it.each(["09:00", "17:00"])("admite la hora límite %s", (hour) => {
    const onValue = vi.fn();
    render(
      <Field
        initial="2026-03-10T12:00"
        min="2026-03-10T09:00"
        max="2026-03-10T17:00"
        onValue={onValue}
      />,
    );
    writeTime(hour);
    expect(onValue).toHaveBeenLastCalledWith(`2026-03-10T${hour}`);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("otro día no hereda el límite horario", () => {
    const onValue = vi.fn();
    render(<Field initial="2026-03-11T12:00" min="2026-03-10T09:00" onValue={onValue} />);
    writeTime("07:00");
    expect(onValue).toHaveBeenLastCalledWith("2026-03-11T07:00");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("una hora rechazada detiene el envío aunque el campo sea opcional", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn((event: FormEvent) => event.preventDefault());
    render(
      <form noValidate onSubmit={onSubmit}>
        <Field initial="2026-03-10T12:00" max="2026-03-10T17:00" />
        <button type="submit">Guardar</button>
      </form>,
    );
    writeTime("18:00");
    await user.click(screen.getByRole("button", { name: "Guardar" }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(time()).toHaveFocus();

    writeTime("16:00");
    await user.click(screen.getByRole("button", { name: "Guardar" }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
});
