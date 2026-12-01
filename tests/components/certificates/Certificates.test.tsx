import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import StudentPage from "@/app/(student)/student/certificado/page";
import AdminPage from "@/app/(admin)/admin/certificados/page";
import { AdminCertificateEligibility } from "@/components/certificates/AdminCertificateEligibility";
import { api, apiFetchResponse } from "@/lib/api/client";
import { ApiError } from "@/lib/api/errors";
import { saveReport } from "@/lib/api/reports";
import { renderWithToast } from "@/tests/helpers/renderWithToast";
import type { Certificate, Eligibility } from "@/types/certificate";

vi.mock("@/lib/api/client", () => ({
  api: { get: vi.fn(), post: vi.fn() },
  apiFetchResponse: vi.fn(),
}));
vi.mock("@/lib/api/reports", async (original) => ({
  ...(await original<typeof import("@/lib/api/reports")>()),
  saveReport: vi.fn(),
}));
const eligible: Eligibility = {
  enrollmentId: "m1",
  eligible: true,
  exams: { fulfilled: true, approved: 4, required: 4 },
  payments: { fulfilled: true, balance: 0 },
  practice: {
    fulfilled: true,
    attendedMinutes: 600,
    attendedHours: 10,
    requiredHours: 10,
    requiresReview: false,
  },
};
const certificate: Certificate = {
  id: "c1",
  enrollment_id: "m1",
  student_id: "s1",
  full_name: "María Pérez",
  course_type: "B",
  graduation_date: "2026-12-01",
  verification_code: "a".repeat(43),
  status: "vigente",
  issued_at: "2026-12-01T15:00:00Z",
  revoked_at: null,
  revoked_by: null,
  revoke_reason: null,
  regenerated_from: null,
};
const mockGet = vi.mocked(api.get);
function student(items: unknown[]) {
  mockGet.mockImplementation(async (path) =>
    path === "/certificates/me"
      ? (items as never)
      : ({ enrollments: [{ id: "m1", type: "B" }] } as never),
  );
  renderWithToast(<StudentPage />);
}
function admin() {
  mockGet.mockImplementation(
    async (path) =>
      ({
        items: [certificate],
        total: 42,
        page: Number(new URL(path, "https://test.invalid").searchParams.get("page")),
        pageSize: 20,
      }) as never,
  );
  renderWithToast(<AdminPage />);
}
beforeEach(() => vi.resetAllMocks());

describe("Mi certificado", () => {
  it.each([
    ["exams", { fulfilled: false, approved: 3, required: 4 }, "3 de 4 materias aprobadas"],
    ["payments", { fulfilled: false, balance: 20 }, "Saldo pendiente: $20.00"],
    [
      "practice",
      { ...eligible.practice, fulfilled: false, attendedHours: 6 },
      "6 de 10 horas asistidas",
    ],
  ])("muestra el requisito pendiente %s", async (key, value, detail) => {
    student([{ eligibility: { ...eligible, [key]: value, eligible: false }, certificate: null }]);
    expect(await screen.findByText(detail)).toBeVisible();
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "2");
    expect(await screen.findByText("Matrícula 1 · Tipo B")).toBeVisible();
  });
  it("oculta horas ambiguas", async () => {
    student([
      {
        eligibility: {
          ...eligible,
          eligible: false,
          practice: { ...eligible.practice, requiresReview: true },
        },
        certificate: null,
      },
    ]);
    expect(
      await screen.findByText(
        "Estamos verificando tus horas de práctica. La escuela te contactará.",
      ),
    ).toBeVisible();
    expect(screen.queryByText(/horas asistidas/)).toBeNull();
  });
  it("descarga el vigente aun con requisitos pendientes y toma el nombre del servidor", async () => {
    vi.mocked(apiFetchResponse).mockResolvedValue(
      new Response("PDF", {
        headers: { "Content-Disposition": 'attachment; filename="diploma.pdf"' },
      }),
    );
    vi.mocked(saveReport).mockReturnValue("blob:test");
    student([{ eligibility: { ...eligible, eligible: false }, certificate }]);
    fireEvent.click(await screen.findByRole("button", { name: "Descargar certificado (PDF)" }));
    expect(await screen.findByText("Descarga del certificado iniciada")).toBeVisible();
    expect(apiFetchResponse).toHaveBeenCalledWith("/certificates/c1/pdf", { cache: "no-store" });
    expect(saveReport).toHaveBeenCalledWith({
      blob: expect.objectContaining({ size: 3 }),
      fileName: "diploma.pdf",
    });
  });
  it("muestra el revocado sin motivo ni descarga", async () => {
    student([
      {
        eligibility: eligible,
        certificate: { ...certificate, status: "revocado", revoke_reason: "dato privado" },
      },
    ]);
    expect(
      await screen.findByText("Tu certificado fue revocado. Comunícate con la escuela."),
    ).toBeVisible();
    expect(screen.queryByText("dato privado")).toBeNull();
    expect(screen.queryByRole("button", { name: /descargar/i })).toBeNull();
  });
  it("muestra el vacío", async () => {
    student([]);
    expect(await screen.findByText("Aún no tienes matrículas")).toBeVisible();
  });
});

describe("Certificados de administración", () => {
  it("filtra, busca con debounce y pagina de 20 en 20", async () => {
    admin();
    await screen.findByText("María Pérez");
    fireEvent.change(screen.getByLabelText("Estado"), { target: { value: "vigente" } });
    fireEvent.change(screen.getByLabelText("Tipo de curso"), { target: { value: "B" } });
    fireEvent.change(screen.getByLabelText("Buscar por nombre"), { target: { value: "María" } });
    await waitFor(() =>
      expect(mockGet).toHaveBeenLastCalledWith(
        expect.stringContaining("q=Mar%C3%ADa&status=vigente&courseType=B"),
      ),
    );
    await waitFor(() => expect(screen.getByRole("button", { name: "Siguiente" })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: "Siguiente" }));
    await waitFor(() =>
      expect(mockGet).toHaveBeenLastCalledWith(expect.stringContaining("page=2&pageSize=20")),
    );
  });
  it.each([9, 10, 501])("valida motivo de %i caracteres tras trim", async (length) => {
    admin();
    vi.mocked(api.post).mockResolvedValue(certificate);
    fireEvent.click(await screen.findByRole("button", { name: "Revocar" }));
    fireEvent.change(screen.getByLabelText("Motivo de revocación"), {
      target: { value: " " + "x".repeat(length) + " " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Confirmar revocación" }));
    if (length === 10) {
      expect(await screen.findByText("Certificado revocado")).toBeVisible();
      expect(api.post).toHaveBeenCalledWith("/admin/certificates/c1/revoke", {
        reason: "x".repeat(length),
      });
    } else {
      expect(
        await screen.findByText("Escribe un motivo de 10 a 500 caracteres."),
      ).toBeInTheDocument();
      expect(api.post).not.toHaveBeenCalled();
    }
  });
  it("regenerar muestra el 409 del servidor y recarga", async () => {
    admin();
    vi.mocked(api.post).mockRejectedValue(new ApiError("El certificado ya fue regenerado", 409));
    fireEvent.click(await screen.findByRole("button", { name: "Regenerar" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirmar regeneración" }));
    expect(await screen.findByText("El certificado ya fue regenerado")).toBeVisible();
    await waitFor(() => expect(mockGet.mock.calls.length).toBeGreaterThan(1));
  });
  it("la ficha deriva al módulo cuando evalúa una matrícula elegible sin vigente", async () => {
    mockGet.mockResolvedValue(eligible);
    vi.mocked(api.post).mockResolvedValue({ eligible, eligibility: eligible, certificate: null });
    renderWithToast(<AdminCertificateEligibility enrollmentId="m1" />);
    fireEvent.click(await screen.findByRole("button", { name: "Evaluar y emitir" }));
    expect(await screen.findByRole("link", { name: "Certificados" })).toHaveAttribute(
      "href",
      "/admin/certificados",
    );
  });
});
