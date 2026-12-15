"use client";

import { useEffect, useId, useState, type CSSProperties, type Ref } from "react";
import { AnimatePresence, animate, motion, useReducedMotion } from "framer-motion";
import { Button, EmptyState, Pagination, StatusBadge } from "@/components/ui";
import { ChevronRightIcon } from "@/components/ui/icons";
import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/errors";
import type { InstructorRatingList, InstructorRatingSummary } from "@/types/instructorRating";
import { RatingDetailDrawer } from "./RatingDetailDrawer";
import { RatingStars, ScoreBar, formatScore, ratingCount, ratingEase } from "./ratingVisuals";
import styles from "./ratings.module.css";

const pageSize = 10;
const requestSize = 100;
const endpoint = "/admin/instructor-ratings";
const integer = new Intl.NumberFormat("es-EC");

async function loadRanking(signal: AbortSignal) {
  const load = (page: number) =>
    api.get<InstructorRatingList>(`${endpoint}?page=${page}&pageSize=${requestSize}`, { signal });
  const first = await load(1);
  const items = [...first.items];

  // Read the remaining pages in order, preserving the server's tie-breaks.
  for (let page = 2; page <= Math.ceil(first.total / first.pageSize); page++) {
    const next = await load(page);
    if (next.total !== first.total || next.page !== page || next.pageSize !== first.pageSize)
      throw new Error("Ranking changed during pagination");
    items.push(...next.items);
  }

  if (
    items.length !== first.total ||
    new Set(items.map((item) => item.instructorId)).size !== first.total
  )
    throw new Error("Incomplete ranking");
  return items;
}

function getMetrics(items: InstructorRatingSummary[]) {
  let responses = 0;
  let evaluated = 0;
  let minSum = 0;
  let maxSum = 0;

  for (const item of items) {
    if (!item.responses) continue;
    responses += item.responses;
    evaluated++;
    if (item.average === null) {
      minSum += item.responses;
      maxSum += 5 * item.responses;
      continue;
    }
    // Scores are integers, and the API rounds each mean to two decimals.
    const cents = Math.round(item.average * 100);
    minSum += Math.max(item.responses, Math.ceil(((2 * cents - 1) * item.responses) / 200));
    maxSum += Math.min(5 * item.responses, Math.ceil(((2 * cents + 1) * item.responses) / 200) - 1);
  }

  const average =
    responses && formatScore(minSum / responses) === formatScore(maxSum / responses)
      ? minSum / responses
      : null;
  return { responses, evaluated, average };
}

function CountUp({ value, decimal = false }: { value: number; decimal?: boolean }) {
  const reduce = useReducedMotion();
  const [animated, setAnimated] = useState(0);
  const format = decimal ? formatScore : (count: number) => integer.format(Math.round(count));

  useEffect(() => {
    if (reduce || !value) return;
    const controls = animate(0, value, { duration: 0.42, ease: ratingEase, onUpdate: setAnimated });
    return () => controls.stop();
  }, [reduce, value]);

  return (
    <>
      <span aria-hidden="true">{format(reduce ? value : animated)}</span>
      <span className="sr-only">{format(value)}</span>
    </>
  );
}

function RatingMetrics({ items }: { items: InstructorRatingSummary[] }) {
  const { average, responses, evaluated } = getMetrics(items);
  return (
    <dl className={styles.metrics} aria-label="Resumen global">
      {average !== null && (
        <div>
          <dt>Promedio general</dt>
          <dd>
            <CountUp value={average} decimal /> <small>/ 5</small>
          </dd>
        </div>
      )}
      <div>
        <dt>Total de calificaciones</dt>
        <dd>
          <CountUp value={responses} />
        </dd>
      </div>
      <div>
        <dt>Instructores evaluados</dt>
        <dd>
          <CountUp value={evaluated} />
        </dd>
      </div>
    </dl>
  );
}

function RatingCard({
  item,
  position,
  podium = false,
  delay,
  onOpen,
  ref,
}: {
  item: InstructorRatingSummary;
  position?: number;
  podium?: boolean;
  delay: number;
  onOpen: () => void;
  ref?: Ref<HTMLLIElement>;
}) {
  const nameId = useId();
  const summaryId = useId();
  const { instructorName, average, responses, active } = item;
  const initials =
    instructorName
      .trim()
      .split(/\s+/u)
      .slice(0, 2)
      .map((part) => Array.from(part)[0])
      .join("")
      .toLocaleUpperCase("es") || "IN";
  const reduce = useReducedMotion();

  return (
    <motion.li
      ref={ref}
      layout={reduce ? false : "position"}
      data-place={podium ? position : undefined}
      initial={reduce ? false : { opacity: 0, transform: "translateY(8px)" }}
      animate={{ opacity: 1, transform: "translateY(0)" }}
      exit={reduce ? undefined : { opacity: 0 }}
      transition={{
        duration: 0.2,
        delay,
        ease: ratingEase,
        layout: { duration: 0.24, ease: ratingEase },
      }}
    >
      <button
        type="button"
        aria-labelledby={nameId}
        aria-describedby={summaryId}
        aria-haspopup="dialog"
        onClick={onOpen}
        className={podium ? styles.podiumCard : styles.row}
        data-ranked={position !== undefined}
        data-rated={responses > 0}
      >
        <span id={summaryId} hidden>
          {position !== undefined && `Puesto ${position}. `}
          {!active && "Inactivo. "}
          {responses > 0 && average !== null
            ? `${formatScore(average)} de 5 estrellas. ${ratingCount(responses)}.${position === undefined ? ` ${responses} de 3 para entrar en el ranking.` : ""}`
            : "Sin calificaciones"}
        </span>
        {position !== undefined && (
          <span className={styles.place} aria-hidden="true">
            {podium ? `${position}.º` : position}
          </span>
        )}
        <span className={styles.identity}>
          <span className={styles.avatar} aria-hidden="true">
            {initials}
          </span>
          <span className={styles.identityText}>
            <strong id={nameId}>{instructorName}</strong>
            {!active && <StatusBadge status="inactivo" />}
          </span>
        </span>
        {responses > 0 && average !== null ? (
          <>
            <span className={styles.score}>
              <RatingStars value={average} />
              <span aria-hidden="true" className={styles.scoreNumber}>
                {formatScore(average)}
              </span>
            </span>
            {!podium && <ScoreBar value={average / 5} />}
            <span className={styles.responseCount}>
              {position === undefined ? (
                <span aria-label={`${ratingCount(responses)} de las 3 necesarias para el ranking`}>
                  {responses} de 3
                </span>
              ) : (
                ratingCount(responses)
              )}
            </span>
          </>
        ) : (
          <span className={styles.responseCount}>Sin calificaciones</span>
        )}
        <ChevronRightIcon className={styles.arrow} />
        {podium && position === 1 && <span className={styles.shine} aria-hidden="true" />}
      </button>
    </motion.li>
  );
}

export function InstructorRatings() {
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<InstructorRatingSummary | null>(null);
  const [items, setItems] = useState<InstructorRatingSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const reduce = useReducedMotion();

  useEffect(() => {
    const controller = new AbortController();
    loadRanking(controller.signal)
      .then((ranking) => {
        if (!controller.signal.aborted) setItems(ranking);
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setError(cause instanceof ApiError ? cause.message : "No se pudo cargar el listado.");
        }
      });
    return () => controller.abort();
  }, [attempt]);

  const podium =
    items?.filter((item) => item.rankingEligible && item.responses >= 3).slice(0, 3) ?? [];
  const podiumIds = new Set(podium.map((item) => item.instructorId));
  const rest =
    items
      ?.map((item, index) => ({
        item,
        position: item.rankingEligible && item.responses >= 3 ? index + 1 : undefined,
      }))
      .filter(({ item }) => !podiumIds.has(item.instructorId)) ?? [];
  const visible = rest.slice((page - 1) * pageSize, page * pageSize);
  const groups = [
    { title: "Clasificación", rows: visible.filter(({ position }) => position !== undefined) },
    {
      title: "Aún con pocas calificaciones",
      rows: visible.filter(({ item, position }) => position === undefined && item.responses > 0),
    },
    { title: null, rows: visible.filter(({ item }) => item.responses === 0) },
  ];

  return (
    <section aria-label="Ranking de instructores" className={styles.ranking}>
      <header className={styles.heading}>
        <h2>Calificaciones de instructores</h2>
        <p>
          Todas las prácticas y cursos. Se necesitan al menos 3 calificaciones para entrar en el
          ranking.
        </p>
      </header>
      {error ? (
        <EmptyState
          error
          title="No se pudo cargar el ranking"
          description={error}
          action={
            <Button
              variant="secondary"
              onClick={() => {
                setError(null);
                setAttempt((value) => value + 1);
              }}
            >
              Reintentar
            </Button>
          }
        />
      ) : !items ? (
        <div className={styles.skeletons} role="status">
          <span className="sr-only">Cargando ranking…</span>
          <div />
          <div />
          <div />
        </div>
      ) : items.length === 0 ? (
        <EmptyState title="No hay instructores para mostrar" />
      ) : (
        <>
          <RatingMetrics items={items} />
          {podium.length > 0 && (
            <section aria-label="Podio de instructores" className={styles.group}>
              <h3>Podio</h3>
              <ol className={styles.podium} style={{ "--places": podium.length } as CSSProperties}>
                {podium.map((item, index) => (
                  <RatingCard
                    key={item.instructorId}
                    item={item}
                    position={index + 1}
                    podium
                    delay={reduce ? 0 : index * 0.055}
                    onOpen={() => setSelected(item)}
                  />
                ))}
              </ol>
            </section>
          )}
          {rest.length > 0 && (
            <motion.div
              layout={reduce ? false : true}
              className={styles.results}
              transition={{ duration: 0.24, ease: ratingEase }}
            >
              {groups.map(
                ({ title, rows }) =>
                  (rows.length > 0 || rest.length > pageSize) && (
                    <section
                      className={styles.group}
                      aria-label={title ?? "Instructores por evaluar"}
                      key={title ?? "unrated"}
                      hidden={rows.length === 0}
                    >
                      {title && <h3>{title}</h3>}
                      <ul className={styles.rows}>
                        <AnimatePresence initial={page === 1} mode={reduce ? "sync" : "popLayout"}>
                          {rows.map(({ item, position }, index) => (
                            <RatingCard
                              key={item.instructorId}
                              item={item}
                              position={position}
                              delay={reduce ? 0 : Math.min(index, 5) * 0.032}
                              onOpen={() => setSelected(item)}
                            />
                          ))}
                        </AnimatePresence>
                      </ul>
                    </section>
                  ),
              )}
              {rest.length > pageSize && (
                <Pagination
                  total={rest.length}
                  page={page}
                  pageSize={pageSize}
                  singular="instructor"
                  plural="instructores"
                  onPageChange={setPage}
                />
              )}
            </motion.div>
          )}
        </>
      )}
      <RatingDetailDrawer instructor={selected} onClose={() => setSelected(null)} />
    </section>
  );
}
