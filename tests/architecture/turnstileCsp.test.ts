import { describe, expect, it } from "vitest";

import nextConfig from "@/next.config";

describe("CSP y Turnstile", () => {
  it("permite script y marco de Cloudflare sin repetir directivas", async () => {
    const rutas = await nextConfig.headers!();
    const politicas = rutas
      .flatMap((r) => r.headers)
      .filter((h) => h.key === "Content-Security-Policy-Report-Only")
      .map((h) => h.value.split("; "));
    expect(politicas).toHaveLength(2);
    for (const politica of politicas) {
      for (const nombre of ["script-src", "frame-src"]) {
        const directivas = politica.filter((d) => d.startsWith(`${nombre} `));
        expect(directivas).toHaveLength(1);
        expect(directivas[0]).toContain("https://challenges.cloudflare.com");
      }
    }
  });
});
