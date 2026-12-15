import type { Eligibility } from "@/types/certificate";
import { CheckIcon } from "@/components/ui/icons";

const hours = new Intl.NumberFormat("es-EC", { maximumFractionDigits: 2 });
const day = new Intl.DateTimeFormat("es-EC", { dateStyle: "long", timeZone: "UTC" });
export function graduationDate(value: string) {
  return day.format(new Date(value + "T12:00:00Z"));
}

export function CertificateRequirements({
  eligibility,
  admin = false,
}: {
  eligibility: Eligibility;
  admin?: boolean;
}) {
  const { exams, payments, practice } = eligibility;
  const requirements = [
    {
      title: "Exámenes",
      fulfilled: exams.fulfilled,
      detail: `${exams.approved} de ${exams.required} materias aprobadas`,
    },
    {
      title: "Pagos",
      fulfilled: payments.fulfilled,
      detail: payments.fulfilled
        ? "Sin saldo pendiente"
        : payments.balance == null
          ? "Saldo pendiente de confirmar"
          : `Saldo pendiente: $${payments.balance.toFixed(2)}`,
    },
    {
      title: "Prácticas",
      fulfilled: practice.fulfilled && !practice.requiresReview,
      detail: practice.requiresReview
        ? admin
          ? "Revisa a qué matrícula corresponden las horas de práctica."
          : "Estamos verificando tus horas de práctica. La escuela te contactará."
        : practice.attendedHours == null || practice.requiredHours == null
          ? "Horas de práctica pendientes de confirmar"
          : `${hours.format(practice.attendedHours)} de ${hours.format(practice.requiredHours)} horas asistidas`,
    },
  ];
  const completed = requirements.filter((item) => item.fulfilled).length;
  return (
    <div className="space-y-4">
      <div
        role="progressbar"
        aria-label="Requisitos cumplidos"
        aria-valuemin={0}
        aria-valuemax={3}
        aria-valuenow={completed}
        className="grid grid-cols-3 gap-1.5"
      >
        {requirements.map(({ title }, index) => (
          <span key={title} className="h-1.5 overflow-hidden rounded-full bg-bg-sunken">
            <span
              className={`block h-full origin-left rounded-full bg-accent-red motion-safe:transition-transform motion-safe:duration-200 ${index < completed ? "scale-x-100" : "scale-x-0"}`}
            />
          </span>
        ))}
      </div>
      <ul className="space-y-3">
        {requirements.map(({ title, fulfilled, detail }) => (
          <li key={title} className="flex items-start gap-3">
            <span
              className={`grid size-6 shrink-0 place-items-center rounded-full ${fulfilled ? "bg-status-success-bg text-status-success" : "bg-status-warning-bg text-status-warning"}`}
              aria-hidden="true"
            >
              {fulfilled ? (
                <CheckIcon className="size-4" />
              ) : (
                <span className="size-2 rounded-full border border-current" />
              )}
            </span>
            <div>
              <p className="text-sm font-semibold text-text-primary">
                {title}
                <span className="sr-only">: {fulfilled ? "Cumplido" : "Pendiente"}</span>
              </p>
              <p className="text-sm text-text-secondary">{detail}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
