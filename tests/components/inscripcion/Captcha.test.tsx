import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PasoCodigo } from "@/components/inscripcion/pasos/PasoCodigo";
import { PasoCorreo } from "@/components/inscripcion/pasos/PasoCorreo";

const api = vi.hoisted(() => ({ verificarCorreo: vi.fn() }));
vi.mock("@/lib/api/inscripcion", () => ({
  verificarCorreo: api.verificarCorreo,
  confirmarCodigo: vi.fn(),
  getProgreso: vi.fn(),
}));

type Opciones = Record<string, (token?: string) => void>;
let widgets: Opciones[] = [];
const turnstile = {
  render: vi.fn((_el: HTMLElement, options: unknown) => {
    widgets.push(options as Opciones);
    return `w${widgets.length}`;
  }),
  reset: vi.fn(),
  remove: vi.fn(),
};
const activo = { provider: "turnstile" as const, siteKey: "clave-de-prueba" };

function correo(captcha: { provider: "turnstile" | "off"; siteKey: string | null }) {
  return render(
    <PasoCorreo
      correo="alumno@example.com"
      courseId="curso"
      captcha={captcha}
      onCorreoChange={vi.fn()}
      onEnviado={vi.fn()}
      onVolver={vi.fn()}
      onCerrado={vi.fn()}
    />,
  );
}
const enviar = () => fireEvent.click(screen.getByRole("button", { name: "Enviar código" }));
const resolver = (token: string) => act(() => widgets.at(-1)!.callback(token));

describe("Captcha de inscripción", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    widgets = [];
    window.turnstile = turnstile;
    api.verificarCorreo.mockResolvedValue({ message: "ok" });
  });
  afterEach(() => {
    delete window.turnstile;
    vi.useRealTimers();
  });

  it("con off no monta el widget ni envía captchaToken", async () => {
    correo({ provider: "off", siteKey: null });
    expect(screen.queryByTestId("captcha")).toBeNull();
    enviar();
    await waitFor(() =>
      expect(api.verificarCorreo).toHaveBeenCalledWith({
        correo: "alumno@example.com",
        courseId: "curso",
      }),
    );
    expect(turnstile.render).not.toHaveBeenCalled();
  });

  it("con turnstile exige el token y lo envía", async () => {
    correo(activo);
    await waitFor(() => expect(widgets).toHaveLength(1));
    expect(widgets[0].sitekey).toBe("clave-de-prueba");
    enviar();
    expect(screen.getByText(/Completa la verificación de seguridad/)).toBeInTheDocument();
    expect(api.verificarCorreo).not.toHaveBeenCalled();
    resolver("token-1");
    enviar();
    await waitFor(() =>
      expect(api.verificarCorreo).toHaveBeenCalledWith(
        expect.objectContaining({ captchaToken: "token-1" }),
      ),
    );
  });

  it("reinicia el widget si el token expira", async () => {
    correo(activo);
    await waitFor(() => expect(widgets).toHaveLength(1));
    resolver("token-1");
    act(() => widgets[0]["expired-callback"]());
    expect(turnstile.reset).toHaveBeenCalledWith("w1");
    enviar();
    expect(api.verificarCorreo).not.toHaveBeenCalled();
  });

  it("si la petición falla monta un widget nuevo y no reutiliza el token", async () => {
    api.verificarCorreo.mockRejectedValue(new Error("fallo"));
    correo(activo);
    await waitFor(() => expect(widgets).toHaveLength(1));
    resolver("token-1");
    enviar();
    await waitFor(() => expect(widgets).toHaveLength(2));
    expect(turnstile.remove).toHaveBeenCalledWith("w1");
    enviar();
    expect(api.verificarCorreo).toHaveBeenCalledTimes(1);
  });

  it("el reenvío del código también envía captchaToken", async () => {
    vi.useFakeTimers();
    render(
      <PasoCodigo
        correo="alumno@example.com"
        courseId="curso"
        captcha={activo}
        onVerificado={vi.fn()}
        onCambiarCorreo={vi.fn()}
        onCerrado={vi.fn()}
      />,
    );
    expect(screen.queryByTestId("captcha")).toBeNull();
    for (let s = 0; s < 60; s += 1) await act(() => vi.advanceTimersByTimeAsync(1000));
    expect(widgets).toHaveLength(1);
    resolver("token-2");
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Reenviar código" }));
    });
    expect(api.verificarCorreo).toHaveBeenCalledWith(
      expect.objectContaining({ captchaToken: "token-2" }),
    );
  });
});
