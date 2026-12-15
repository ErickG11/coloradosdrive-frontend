import { render, screen, within, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { InstructorRatings } from "@/app/(admin)/admin/instructors/InstructorRatings";
import { api } from "@/lib/api/client";
import type { InstructorRatingDetail, InstructorRatingList } from "@/types/instructorRating";

vi.mock("@/lib/api/client", () => ({ api: { get: vi.fn() } }));
const get = vi.mocked(api.get);
const ranking: InstructorRatingList = {
  items: [
    {
      instructorId: "a",
      instructorName: "Zulma",
      active: true,
      average: 4.25,
      responses: 4,
      rankingEligible: true,
      label: "",
    },
    {
      instructorId: "b",
      instructorName: "Ana",
      active: false,
      average: 5,
      responses: 1,
      rankingEligible: false,
      label: "pocas calificaciones",
    },
    {
      instructorId: "c",
      instructorName: "Carlos",
      active: true,
      average: null,
      responses: 0,
      rankingEligible: false,
      label: "sin calificaciones",
    },
  ],
  total: 3,
  page: 1,
  pageSize: 10,
};
const detail: InstructorRatingDetail = {
  instructorId: "a",
  average: 4.25,
  responses: 24,
  rankingEligible: true,
  label: "",
  distribution: [
    { stars: 5, count: 18, percentage: 75 },
    { stars: 4, count: 0, percentage: 0 },
    { stars: 3, count: 0, percentage: 0 },
    { stars: 2, count: 6, percentage: 25 },
    { stars: 1, count: 0, percentage: 0 },
  ],
  items: [
    { score: 5, comment: "Explica con paciencia" },
    { score: 2, comment: null },
  ],
  total: 24,
  page: 1,
  pageSize: 10,
};

describe("Ranking administrativo de calificaciones", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    get.mockImplementation(async (path) =>
      path.startsWith("/admin/instructor-ratings?") ? ranking : detail,
    );
  });

  it("conserva el orden del backend, muestra promedio, cantidad, inactividad y pocas respuestas", async () => {
    render(<InstructorRatings />);
    expect(screen.getByRole("status")).toHaveTextContent("Cargando ranking");
    const podium = await screen.findByRole("region", { name: "Podio de instructores" });
    const first = within(podium).getByRole("button", { name: "Zulma" });
    expect(first).toHaveAccessibleDescription("Puesto 1. 4,25 de 5 estrellas. 4 calificaciones.");
    const few = screen.getByRole("region", { name: "Aún con pocas calificaciones" });
    const ana = within(few).getByRole("button", { name: "Ana" });
    expect(ana).toHaveTextContent("Inactivo");
    expect(ana).toHaveTextContent("1 de 3");
    const carlos = within(
      screen.getByRole("region", { name: "Instructores por evaluar" }),
    ).getByRole("button", { name: "Carlos" });
    expect(carlos).toHaveAccessibleDescription("Sin calificaciones");
  });

  it("pagina el ranking y mantiene la posición global", async () => {
    const user = userEvent.setup();
    const items = Array.from({ length: 14 }, (_, index) => ({
      ...ranking.items[0],
      instructorId: String(index + 1),
      instructorName: `Instructor ${index + 1}`,
    }));
    get.mockResolvedValue({ ...ranking, items, total: items.length, pageSize: 100 });
    render(<InstructorRatings />);
    await user.click(await screen.findByRole("button", { name: "Siguiente" }));
    expect(
      await screen.findByRole("button", { name: "Instructor 14" }),
    ).toHaveAccessibleDescription(/^Puesto 14\./);
    expect(screen.getByRole("button", { name: "Instructor 1" })).toBeInTheDocument();
  });

  it("abre el detalle por teclado, muestra el desglose completo y solo puntuación/comentario", async () => {
    const user = userEvent.setup();
    get.mockImplementation(async (path) =>
      path.startsWith("/admin/instructor-ratings?")
        ? ranking
        : {
            ...detail,
            studentName: "ALUMNO_SECRETO",
            practiceSlotId: "FRANJA_SECRETA",
            createdAt: "FECHA_SECRETA",
            items: detail.items.map((item) => ({
              ...item,
              studentEmail: "correo-secreto@example.com",
              studentId: "ID_SECRETO",
            })),
          },
    );
    render(<InstructorRatings />);
    const trigger = await screen.findByRole("button", { name: "Zulma" });
    trigger.focus();
    await user.keyboard("{Enter}");
    const dialog = await screen.findByRole("dialog", { name: "Calificaciones de Zulma" });
    const content = within(dialog);
    expect(await content.findByText("Explica con paciencia")).toBeInTheDocument();
    expect(content.getByLabelText("2 de 5 estrellas")).toBeInTheDocument();
    expect(content.queryByText(/sin comentario/i)).not.toBeInTheDocument();
    const bars = content.getAllByRole("meter");
    expect(bars.map((bar) => bar.getAttribute("aria-label"))).toEqual([
      "5 estrellas",
      "4 estrellas",
      "3 estrellas",
      "2 estrellas",
      "1 estrella",
    ]);
    expect(bars[0]).toHaveAttribute("aria-valuenow", "75");
    expect(bars[0]).toHaveAttribute("aria-valuetext", "18 calificaciones, 75%");
    expect(dialog).not.toHaveTextContent(/SECRETO|SECRETA|correo-secreto/);
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(trigger).toHaveFocus();
  });

  it("pagina comentarios sin recalcular los porcentajes de todas las respuestas", async () => {
    const user = userEvent.setup();
    get.mockImplementation(async (path) =>
      path.startsWith("/admin/instructor-ratings?")
        ? ranking
        : path.includes("page=2")
          ? { ...detail, page: 2, items: [{ score: 5, comment: "Otra página" }] }
          : detail,
    );
    render(<InstructorRatings />);
    await user.click(await screen.findByRole("button", { name: "Zulma" }));
    const dialog = within(await screen.findByRole("dialog"));
    await dialog.findByText("Explica con paciencia");
    await user.click(dialog.getByRole("button", { name: "Siguiente" }));
    expect(await dialog.findByText("Otra página")).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith("/admin/instructor-ratings/a?page=2&pageSize=10");
    expect(dialog.getAllByRole("meter")[0]).toHaveAttribute("aria-valuenow", "75");
    expect(dialog.queryByText("Explica con paciencia")).not.toBeInTheDocument();
  });

  it("sin respuestas muestra el estado vacío sin barras ni paginación", async () => {
    const user = userEvent.setup();
    get.mockImplementation(async (path) =>
      path.startsWith("/admin/instructor-ratings?")
        ? ranking
        : {
            ...detail,
            instructorId: "c",
            average: null,
            responses: 0,
            rankingEligible: false,
            total: 0,
            items: [],
            distribution: detail.distribution.map((entry) => ({
              ...entry,
              count: 0,
              percentage: 0,
            })),
          },
    );
    render(<InstructorRatings />);
    await user.click(await screen.findByRole("button", { name: "Carlos" }));
    const dialog = within(await screen.findByRole("dialog"));
    await dialog.findByText("Este instructor aún no tiene respuestas vigentes.");
    expect(dialog.queryByRole("meter")).not.toBeInTheDocument();
    expect(dialog.queryByRole("navigation")).not.toBeInTheDocument();
    expect(dialog.queryByLabelText(/de 5 estrellas/)).not.toBeInTheDocument();
  });

  it("muestra ranking vacío", async () => {
    get.mockResolvedValue({ ...ranking, items: [], total: 0 });
    render(<InstructorRatings />);
    expect(await screen.findByText("No hay instructores para mostrar")).toBeInTheDocument();
  });

  it("permite reintentar un error del ranking", async () => {
    const user = userEvent.setup();
    get.mockRejectedValueOnce(new Error("fallo"));
    render(<InstructorRatings />);
    expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo cargar el listado");
    await user.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(await screen.findByRole("button", { name: "Zulma" })).toBeInTheDocument();
  });

  it("muestra carga y error del detalle y permite reintentar", async () => {
    const user = userEvent.setup();
    let rejectDetail: (reason: Error) => void = () => {};
    get.mockImplementation(async (path) =>
      path.startsWith("/admin/instructor-ratings?")
        ? ranking
        : new Promise((_, reject) => {
            rejectDetail = reject;
          }),
    );
    render(<InstructorRatings />);
    await user.click(await screen.findByRole("button", { name: "Zulma" }));
    const dialog = within(await screen.findByRole("dialog"));
    expect(dialog.getByRole("status")).toHaveTextContent("Cargando calificaciones");
    rejectDetail(new Error("fallo"));
    expect(await dialog.findByRole("alert")).toHaveTextContent(
      "No se pudieron cargar las calificaciones",
    );
    get.mockResolvedValue(detail);
    await user.click(dialog.getByRole("button", { name: "Reintentar" }));
    expect(await dialog.findByText("Explica con paciencia")).toBeInTheDocument();
  });
});
