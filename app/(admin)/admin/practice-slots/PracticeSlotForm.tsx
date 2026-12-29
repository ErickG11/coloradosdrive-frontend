"use client";

import { useState, type FormEvent } from "react";

import { Button, FormError, Input, Select } from "@/components/ui";
import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/errors";
import type {
  Cohort,
  CreatePracticeSlotInput,
  PracticeSlot,
  UpdatePracticeSlotInput,
  UserSummary,
} from "@/types";
import { useToast } from "@/components/ui/Toast";
import { DateTimeField } from "@/components/ui/date/DateTimeField";
import { guayaquilToIso, isoToGuayaquil } from "@/lib/utils/content";
import { shortDate } from "@/lib/utils/shortDate";

interface PracticeSlotFormValues {
  cohortId: string;
  instructorId: string;
  /** «AAAA-MM-DDTHH:mm» en hora de Guayaquil, no la del navegador. */
  scheduledAt: string;
  durationMinutes: string;
}

function buildValues(slot: PracticeSlot | undefined, initialScheduledAt: string | undefined) {
  if (slot) {
    return {
      cohortId: slot.cohortId,
      instructorId: slot.instructorId,
      scheduledAt: isoToGuayaquil(slot.scheduledAt),
      durationMinutes: String(slot.durationMinutes),
    };
  }
  return {
    cohortId: "",
    instructorId: "",
    scheduledAt: initialScheduledAt ? isoToGuayaquil(initialScheduledAt) : "",
    durationMinutes: "",
  };
}

export interface PracticeSlotFormProps {
  cohorts: Cohort[];
  instructors: UserSummary[];
  /** Presente => modo edición (PATCH). Ausente => modo creación (POST). */
  slot?: PracticeSlot;
  /** Prefilled al crear desde un clic en una celda vacía del calendario. */
  initialScheduledAt?: string;
  onSaved: (slot: PracticeSlot) => void;
  onCancel: () => void;
}

// Vive dentro de un Modal (calendario admin), no en una ruta /new o
// /[id]/edit propia: termina avisando con onSaved/onCancel en vez de
// navegar con router.push, a diferencia de CohortForm/ExamForm.
export function PracticeSlotForm({
  cohorts,
  instructors,
  slot,
  initialScheduledAt,
  onSaved,
  onCancel,
}: PracticeSlotFormProps) {
  const isEditMode = Boolean(slot);
  const toast = useToast();
  const [values, setValues] = useState<PracticeSlotFormValues>(() =>
    buildValues(slot, initialScheduledAt),
  );
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const cohort = cohorts.find((item) => item.id === values.cohortId);

  function updateField<K extends keyof PracticeSlotFormValues>(
    field: K,
    value: PracticeSlotFormValues[K],
  ) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const iso = guayaquilToIso(values.scheduledAt);
      if (!iso) {
        setError("Elige la fecha y la hora de la franja.");
        setIsSubmitting(false);
        return;
      }
      // La fecha pudo elegirse antes que la cohorte (p. ej. desde el calendario).
      const day = values.scheduledAt.slice(0, 10);
      if (
        cohort &&
        values.scheduledAt !== buildValues(slot, undefined).scheduledAt &&
        (day < cohort.fechaInicioCurso || day > cohort.fechaFinCurso)
      ) {
        setError("La fecha de la franja está fuera de las fechas del curso de la cohorte.");
        setIsSubmitting(false);
        return;
      }
      const scheduledAt = new Date(iso).toISOString();
      const saved = slot
        ? await api.patch<PracticeSlot>(`/practice-slots/${slot.id}`, {
            instructorId: values.instructorId,
            scheduledAt,
            durationMinutes: Number(values.durationMinutes),
          } satisfies UpdatePracticeSlotInput)
        : await api.post<PracticeSlot>("/practice-slots", {
            cohortId: values.cohortId,
            instructorId: values.instructorId,
            scheduledAt,
            durationMinutes: Number(values.durationMinutes),
          } satisfies CreatePracticeSlotInput);

      toast.success(slot ? "Franja actualizada." : "Franja creada.");
      onSaved(saved);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "No se pudo guardar la franja.");
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={(event) => void handleSubmit(event)} className="flex flex-col gap-4">
      <div>
        <Select
          label="Cohorte"
          name="cohortId"
          required
          disabled={isEditMode}
          value={values.cohortId}
          onChange={(event) => updateField("cohortId", event.target.value)}
        >
          <option value="" disabled>
            Selecciona una cohorte
          </option>
          {cohorts.map((cohort) => (
            <option key={cohort.id} value={cohort.id}>
              {cohort.nombre}
            </option>
          ))}
        </Select>
        {isEditMode ? (
          <p className="mt-1 text-sm text-text-secondary">
            La cohorte no se puede cambiar una vez creada la franja.
          </p>
        ) : null}
      </div>

      <Select
        label="Instructor"
        name="instructorId"
        required
        value={values.instructorId}
        onChange={(event) => updateField("instructorId", event.target.value)}
      >
        <option value="" disabled>
          Selecciona un instructor
        </option>
        {instructors.map((instructor) => (
          <option key={instructor.id} value={instructor.id}>
            {instructor.nombreCompleto}
          </option>
        ))}
      </Select>

      <DateTimeField
        label="Fecha y hora"
        name="scheduledAt"
        required
        min={cohort ? `${cohort.fechaInicioCurso}T00:00` : undefined}
        max={cohort ? `${cohort.fechaFinCurso}T23:59` : undefined}
        value={values.scheduledAt}
        onChange={(value) => updateField("scheduledAt", value)}
      />
      {cohort ? (
        <p className="text-sm text-text-secondary">
          Solo fechas del curso: del {shortDate(cohort.fechaInicioCurso)} al{" "}
          {shortDate(cohort.fechaFinCurso)}.
        </p>
      ) : null}

      <Input
        label="Duración (minutos)"
        name="durationMinutes"
        type="number"
        min="1"
        step="1"
        required
        value={values.durationMinutes}
        onChange={(event) => updateField("durationMinutes", event.target.value)}
      />

      {error ? <FormError>{error}</FormError> : null}

      <div className="flex justify-end gap-3">
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" isLoading={isSubmitting}>
          {isEditMode ? "Guardar cambios" : "Crear franja"}
        </Button>
      </div>
    </form>
  );
}
