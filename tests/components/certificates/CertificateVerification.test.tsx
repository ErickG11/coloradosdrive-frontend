import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { CertificateVerification } from "@/components/certificates/CertificateVerification";
import { ThemeProvider } from "@/components/theme/ThemeProvider";

const lookup = vi.fn<typeof fetch>();
const code = "a".repeat(43);
beforeEach(() => {
  lookup.mockReset();
  vi.stubGlobal("fetch", lookup);
});
afterEach(() => vi.unstubAllGlobals());
function view(value = code) {
  render(
    <ThemeProvider>
      <CertificateVerification code={value} />
    </ThemeProvider>,
  );
}

it("muestra únicamente los datos públicos y consulta sin credenciales", async () => {
  lookup.mockResolvedValue(
    Response.json({
      estado: "válido",
      nombre: "María Pérez",
      tipoCurso: "B",
      fechaGraduacion: "2026-12-01",
      cedula: "privado",
    }),
  );
  view();
  expect(await screen.findByText("María Pérez")).toBeVisible();
  expect(screen.getByText("Tipo B")).toBeVisible();
  expect(screen.queryByText("privado")).toBeNull();
  expect(lookup).toHaveBeenCalledWith(
    `http://localhost:3000/public/certificates/${code}`,
    expect.objectContaining({ credentials: "omit", cache: "no-store" }),
  );
  expect(new Headers(lookup.mock.calls[0][1]?.headers).has("Authorization")).toBe(false);
});
it.each([
  [
    200,
    { estado: "revocado", nombre: "dato privado" },
    "Este certificado fue revocado y ya no es válido.",
  ],
  [404, {}, "No encontramos un certificado con este código."],
  [429, {}, "Demasiadas consultas. Intenta de nuevo en unos minutos."],
  [503, {}, "No pudimos verificar en este momento. Intenta de nuevo."],
])("muestra el estado HTTP %s", async (status, body, message) => {
  lookup.mockResolvedValue(Response.json(body, { status }));
  view();
  expect(await screen.findByText(message)).toBeVisible();
  expect(screen.queryByText("dato privado")).toBeNull();
});
it("rechaza el formato sin petición", () => {
  view("invalido");
  expect(screen.getByText("No encontramos un certificado con este código.")).toBeVisible();
  expect(lookup).not.toHaveBeenCalled();
});
it("permite reintentar un fallo de red", async () => {
  lookup
    .mockRejectedValueOnce(new TypeError("offline"))
    .mockResolvedValueOnce(Response.json({ estado: "revocado" }));
  view();
  fireEvent.click(await screen.findByRole("button", { name: "Reintentar" }));
  expect(await screen.findByText(/fue revocado/)).toBeVisible();
});
