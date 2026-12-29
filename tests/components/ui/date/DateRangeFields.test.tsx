import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import { DateRangeFields } from "@/components/ui/date/DateRangeFields";

function Range({
  from = "",
  to = "",
  maxDays,
  onStart = () => {},
  onEnd = () => {},
}: {
  from?: string;
  to?: string;
  maxDays?: number;
  onStart?: (value: string) => void;
  onEnd?: (value: string) => void;
}) {
  const [start, setStart] = useState(from);
  const [end, setEnd] = useState(to);
  return (
    <DateRangeFields
      maxDays={maxDays}
      start={{
        label: "Desde",
        value: start,
        onChange: (value) => {
          setStart(value);
          onStart(value);
        },
      }}
      end={{
        label: "Hasta",
        value: end,
        onChange: (value) => {
          setEnd(value);
          onEnd(value);
        },
      }}
    />
  );
}

async function write(label: string, text: string) {
  const user = userEvent.setup();
  const input = screen.getByLabelText(label);
  await user.clear(input);
  await user.type(input, text);
  return input;
}

const day = (dialog: HTMLElement, number: number) =>
  within(dialog).getByLabelText(new RegExp(`\\b${number} de marzo`));

describe("DateRangeFields", () => {
  it("el inicio no puede pasar del fin", async () => {
    const onStart = vi.fn();
    render(<Range to="2026-03-10" onStart={onStart} />);
    const start = await write("Desde", "11/03/2026");
    expect(start).toHaveAccessibleDescription("No se permiten fechas posteriores al 10 mar 2026.");
    expect(onStart).not.toHaveBeenCalledWith("2026-03-11");
  });

  it("el fin no puede ser anterior al inicio", async () => {
    const onEnd = vi.fn();
    render(<Range from="2026-03-10" onEnd={onEnd} />);
    const end = await write("Hasta", "09/03/2026");
    expect(end).toHaveAccessibleDescription("No se permiten fechas anteriores al 10 mar 2026.");
    expect(onEnd).not.toHaveBeenCalledWith("2026-03-09");
  });

  it.each([
    ["Desde", { to: "2026-03-10" }],
    ["Hasta", { from: "2026-03-10" }],
  ])("admite el mismo día en %s", async (label, props) => {
    const change = vi.fn();
    render(<Range {...props} onStart={change} onEnd={change} />);
    const input = await write(label, "10/03/2026");
    expect(change).toHaveBeenLastCalledWith("2026-03-10");
    expect(input).toHaveAttribute("aria-invalid", "false");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("maxDays cuenta ambos extremos al escribir el fin", async () => {
    const onEnd = vi.fn();
    render(<Range from="2026-03-01" maxDays={5} onEnd={onEnd} />);
    const end = await write("Hasta", "06/03/2026");
    expect(end).toHaveAccessibleDescription("No se permiten fechas posteriores al 5 mar 2026.");
    expect(onEnd).not.toHaveBeenCalledWith("2026-03-06");
    await write("Hasta", "05/03/2026");
    expect(onEnd).toHaveBeenLastCalledWith("2026-03-05");
  });

  it("maxDays cuenta ambos extremos al escribir el inicio", async () => {
    const onStart = vi.fn();
    render(<Range to="2026-03-10" maxDays={5} onStart={onStart} />);
    const start = await write("Desde", "05/03/2026");
    expect(start).toHaveAccessibleDescription("No se permiten fechas anteriores al 6 mar 2026.");
    expect(onStart).not.toHaveBeenCalledWith("2026-03-05");
    await write("Desde", "06/03/2026");
    expect(onStart).toHaveBeenLastCalledWith("2026-03-06");
  });

  it.each(["Desde", "Hasta"])(
    "el calendario de %s marca extremos e intervalo y bloquea lo que no cabe",
    async (label) => {
      const user = userEvent.setup();
      render(<Range from="2026-03-10" to="2026-03-13" />);
      await user.click(screen.getByRole("button", { name: `Abrir calendario: ${label}` }));
      const dialog = screen.getByLabelText(`Calendario: ${label}`);
      const cell = (number: number) => day(dialog, number).closest("td")!;
      expect(cell(10).className).toMatch(/edge/);
      expect(cell(13).className).toMatch(/edge/);
      expect(cell(11).className).toMatch(/between/);
      expect(cell(12).className).toMatch(/between/);
      expect(cell(9).className).not.toMatch(/edge|between/);
      expect(cell(14).className).not.toMatch(/edge|between/);
      if (label === "Desde") expect(day(dialog, 14)).toBeDisabled();
      else expect(day(dialog, 9)).toBeDisabled();
    },
  );
});
