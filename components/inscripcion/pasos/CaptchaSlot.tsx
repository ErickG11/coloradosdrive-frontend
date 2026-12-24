"use client";

// Widget de Cloudflare Turnstile para las peticiones que envían un código al correo.
// Con CAPTCHA_PROVIDER=off no se monta nada ni se carga el script externo.
import { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/Button";
import type { InscripcionConfig } from "@/types/inscripcion";

const SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

interface TurnstileApi {
  render: (container: HTMLElement, options: Record<string, unknown>) => string;
  reset: (widgetId: string) => void;
  remove: (widgetId: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let carga: Promise<TurnstileApi> | null = null;

function cargarTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  carga ??= new Promise<TurnstileApi>((resolve, reject) => {
    const script = document.createElement("script");
    const fallar = () => {
      // Permite reintentar: se descarta la carga fallida.
      carga = null;
      script.remove();
      reject(new Error("turnstile_no_disponible"));
    };
    script.src = SCRIPT;
    script.async = true;
    script.onload = () => (window.turnstile ? resolve(window.turnstile) : fallar());
    script.onerror = fallar;
    document.head.appendChild(script);
  });
  return carga;
}

export function CaptchaSlot({
  siteKey,
  onToken,
}: {
  siteKey: string;
  onToken: (token: string) => void;
}) {
  const contenedor = useRef<HTMLDivElement>(null);
  const [fallo, setFallo] = useState(false);
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    let vigente = true;
    let widgetId: string | undefined;
    cargarTurnstile()
      .then((api) => {
        if (!vigente || !contenedor.current) return;
        const renovar = () => {
          onToken("");
          if (widgetId) api.reset(widgetId);
        };
        widgetId = api.render(contenedor.current, {
          sitekey: siteKey,
          language: "es",
          size: "flexible",
          theme: document.documentElement.classList.contains("dark") ? "dark" : "light",
          "refresh-expired": "manual",
          callback: onToken,
          "expired-callback": renovar,
          "timeout-callback": renovar,
          "error-callback": () => onToken(""),
        });
      })
      .catch(() => {
        if (vigente) setFallo(true);
      });
    return () => {
      vigente = false;
      if (widgetId) window.turnstile?.remove(widgetId);
      onToken("");
    };
  }, [siteKey, onToken, intento]);

  if (fallo)
    return (
      <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-status-error">
        <span>No pudimos cargar la verificación de seguridad.</span>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => {
            setFallo(false);
            setIntento((n) => n + 1);
          }}
        >
          Reintentar verificación
        </Button>
      </div>
    );
  return <div ref={contenedor} data-testid="captcha" className="min-h-16 w-full" />;
}

export const MENSAJE_CAPTCHA_PENDIENTE = "Completa la verificación de seguridad para continuar.";

/** Token de un solo uso: después de cada petición hay que llamar a `reiniciar`. */
export function useCaptcha(config: InscripcionConfig["captcha"]) {
  const requerido = config.provider === "turnstile";
  const [token, setToken] = useState("");
  const [version, setVersion] = useState(0);
  const reiniciar = useCallback(() => {
    setToken("");
    setVersion((v) => v + 1);
  }, []);
  return {
    pendiente: requerido && !token,
    datos: requerido ? { captchaToken: token } : {},
    reiniciar,
    widget: requerido ? (
      <CaptchaSlot key={version} siteKey={config.siteKey ?? ""} onToken={setToken} />
    ) : null,
  };
}
