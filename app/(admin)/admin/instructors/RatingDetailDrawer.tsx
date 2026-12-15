"use client";

import { useId, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Button, EmptyState, Pagination } from "@/components/ui";
import { XIcon } from "@/components/ui/icons";
import { useDialogFocus } from "@/hooks/useDialogFocus";
import { useFetch } from "@/hooks/useFetch";
import type { InstructorRatingDetail, InstructorRatingSummary } from "@/types/instructorRating";
import { RatingStars, ScoreBar, formatScore, ratingCount, ratingEase } from "./ratingVisuals";
import styles from "./ratings.module.css";

const pageSize = 10;

function DetailEmpty() {
  return (
    <div className={styles.detailEmpty}>
      <svg viewBox="0 0 120 104" fill="none" aria-hidden="true">
        <circle cx="60" cy="51" r="45" fill="currentColor" opacity=".07" />
        <path
          d="M28 27h64v47H70l-10 9v-9H28z"
          fill="var(--color-bg-surface)"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path
          d="m60 36 4.4 8.9 9.8 1.4-7.1 6.9 1.7 9.8-8.8-4.6-8.8 4.6 1.7-9.8-7.1-6.9 9.8-1.4z"
          fill="currentColor"
          fillOpacity=".12"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path
          d="M16 32v8m-4-4h8m82 25v10m-5-5h10"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
      <h3>Sin calificaciones</h3>
      <p>Este instructor aún no tiene respuestas vigentes.</p>
    </div>
  );
}

function DetailScore({ average, responses }: { average: number; responses: number }) {
  return (
    <div className={styles.detailScore}>
      <div className={styles.dial} aria-hidden="true">
        <svg viewBox="0 0 120 120" fill="none">
          <circle cx="60" cy="60" r="53" strokeWidth="5" />
          <circle
            cx="60"
            cy="60"
            r="53"
            pathLength="1"
            strokeWidth="5"
            strokeLinecap="round"
            style={{ "--offset": 1 - average / 5 } as CSSProperties}
          />
        </svg>
        <div>
          <strong>{formatScore(average)}</strong>
          <small>/ 5</small>
        </div>
      </div>
      <RatingStars value={average} animate />
      <p>{ratingCount(responses)}</p>
    </div>
  );
}

function RatingDetail({ instructorId }: { instructorId: string }) {
  const [page, setPage] = useState(1);
  const { data, isLoading, error, refetch } = useFetch<InstructorRatingDetail>(
    `/admin/instructor-ratings/${instructorId}?page=${page}&pageSize=${pageSize}`,
  );
  const failure = error || (!isLoading && !data);
  const errorMessage = failure && (
    <EmptyState
      error
      title="No se pudieron cargar las calificaciones"
      description={error ?? "Inténtalo de nuevo."}
      action={
        <Button variant="secondary" onClick={refetch}>
          Reintentar
        </Button>
      }
    />
  );
  const skeletons = (
    <div className={styles.skeletons} role="status">
      <span className="sr-only">Cargando calificaciones…</span>
      <div />
      <div />
      <div />
    </div>
  );

  if (!data) return errorMessage || skeletons;
  if (!data.responses) return <DetailEmpty />;

  return (
    <div className={styles.detailBody}>
      {data.average !== null && <DetailScore average={data.average} responses={data.responses} />}
      <section aria-label="Desglose por estrellas" className={styles.distribution}>
        <h3>Desglose por estrellas</h3>
        {[...data.distribution]
          .sort((a, b) => b.stars - a.stars)
          .map(({ stars, count, percentage }, index) => {
            const label = `${stars} ${stars === 1 ? "estrella" : "estrellas"}`;
            return (
              <div key={stars} className={styles.distributionRow}>
                <span aria-hidden="true">{label}</span>
                <div
                  role="meter"
                  aria-label={label}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={percentage}
                  aria-valuetext={`${ratingCount(count)}, ${percentage}%`}
                >
                  <ScoreBar value={percentage / 100} delay={index * 42} />
                </div>
                <span aria-hidden="true">
                  {count} · {percentage}%
                </span>
              </div>
            );
          })}
      </section>
      <section aria-label="Calificaciones recibidas" className={styles.comments}>
        <h3>Calificaciones recibidas</h3>
        {errorMessage ||
          (isLoading || data.page !== page ? (
            skeletons
          ) : data.items.length ? (
            <ul>
              {data.items.map(({ score, comment }, index) => (
                <li key={`${page}-${index}`}>
                  <RatingStars value={score} />
                  {comment && <p>{comment}</p>}
                </li>
              ))}
            </ul>
          ) : (
            <p>No hay calificaciones en esta página.</p>
          ))}
        {data.total > data.pageSize && (
          <Pagination
            total={data.total}
            page={page}
            pageSize={data.pageSize}
            singular="calificación"
            plural="calificaciones"
            disabled={isLoading}
            onPageChange={setPage}
          />
        )}
      </section>
    </div>
  );
}

function Drawer({
  instructor,
  onClose,
}: {
  instructor: InstructorRatingSummary;
  onClose: () => void;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const reduce = useReducedMotion();
  useDialogFocus(true, panel, onClose);

  return (
    <motion.div
      className={styles.overlay}
      initial={{ opacity: reduce ? 1 : 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduce ? 0 : 0.18 }}
    >
      <div className={styles.scrim} aria-hidden="true" onPointerDown={onClose} />
      <motion.div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={styles.drawer}
        initial={reduce ? false : { transform: "var(--drawer-offset)" }}
        animate={{ transform: "translate(0, 0)" }}
        exit={reduce ? undefined : { transform: "var(--drawer-offset)" }}
        transition={{ duration: reduce ? 0 : 0.28, ease: ratingEase }}
      >
        <header className={styles.drawerHeader}>
          <h2 id={titleId}>Calificaciones de {instructor.instructorName}</h2>
          <button type="button" onClick={onClose} aria-label="Cerrar" className={styles.close}>
            <XIcon className="h-5 w-5" />
          </button>
        </header>
        <RatingDetail instructorId={instructor.instructorId} />
      </motion.div>
    </motion.div>
  );
}

export function RatingDetailDrawer({
  instructor,
  onClose,
}: {
  instructor: InstructorRatingSummary | null;
  onClose: () => void;
}) {
  if (typeof document === "undefined") return null;
  return createPortal(
    <AnimatePresence>
      {instructor && (
        <Drawer key={instructor.instructorId} instructor={instructor} onClose={onClose} />
      )}
    </AnimatePresence>,
    document.body,
  );
}
