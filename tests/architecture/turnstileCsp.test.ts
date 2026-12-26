import { describe, expect, it } from "vitest";

import nextConfig from "@/next.config";

const TURNSTILE = "https://challenges.cloudflare.com";
const RUTAS_DE_PAGO = ["/student/inscripcion", "/student/cuotas"];
const MARCOS_KUSHKI = [
  "https://spa-js-inputs.kushkipagos.com",
  "https://uat-spa-js-inputs.kushkipagos.ninja",
  "https://*.cardinalcommerce.com",
];
const SCRIPTS_DE_PAGO = ["https://cdn.sift.com", "https://*.cardinalcommerce.com"];

async function politicasPorRuta() {
  const rutas = await nextConfig.headers!();
  return rutas.flatMap((ruta) =>
    ruta.headers
      .filter((h) => h.key === "Content-Security-Policy-Report-Only")
      .map((h) => ({ ruta: ruta.source, directivas: h.value.split("; ") })),
  );
}

function fuentes(directivas: string[], nombre: string): string[] {
  const encontradas = directivas.filter((d) => d.startsWith(`${nombre} `));
  // Una directiva repetida se ignora en el navegador.
  expect(encontradas).toHaveLength(1);
  return encontradas[0].split(" ").slice(1);
}

describe("CSP y Turnstile", () => {
  it("define la política general y una por cada ruta de pago", async () => {
    const politicas = await politicasPorRuta();
    expect(politicas.map((p) => p.ruta)).toEqual(["/:path*", ...RUTAS_DE_PAGO]);
  });

  it("permite script y marco de Cloudflare sin repetir directivas", async () => {
    for (const { directivas } of await politicasPorRuta()) {
      for (const nombre of ["script-src", "frame-src"]) {
        expect(fuentes(directivas, nombre)).toContain(TURNSTILE);
      }
    }
  });

  it("abre los orígenes de Kushki solo en las rutas de pago", async () => {
    for (const { ruta, directivas } of await politicasPorRuta()) {
      const esPago = RUTAS_DE_PAGO.includes(ruta);
      // Lista exacta: un origen de más o de menos hace fallar la prueba.
      expect(fuentes(directivas, "script-src").sort()).toEqual(
        ["'self'", "'unsafe-inline'", TURNSTILE, ...(esPago ? SCRIPTS_DE_PAGO : [])].sort(),
      );
      expect(fuentes(directivas, "frame-src")).toEqual([
        "'self'",
        TURNSTILE,
        ...(esPago ? MARCOS_KUSHKI : []),
      ]);
    }
  });
});
