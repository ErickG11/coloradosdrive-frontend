import type { CSSProperties } from "react";
import styles from "./ratings.module.css";

const number = new Intl.NumberFormat("es-EC", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const starPath =
  "m12 2.7 2.85 5.77 6.37.93-4.61 4.49 1.09 6.34L12 17.24l-5.7 2.99 1.09-6.34L2.78 9.4l6.37-.93L12 2.7Z";
export const ratingEase = [0.22, 1, 0.36, 1] as const;
export const formatScore = (value: number) => number.format(value);
export const ratingCount = (count: number) =>
  `${count} ${count === 1 ? "calificación" : "calificaciones"}`;

export function RatingStars({ value, animate = false }: { value: number; animate?: boolean }) {
  const label = Number.isInteger(value) ? value : formatScore(value);
  return (
    <span
      className={styles.stars}
      role="img"
      aria-label={`${label} de 5 estrellas`}
      data-animate={animate}
    >
      {[0, 1, 2, 3, 4].map((index) => (
        <span
          key={index}
          className={styles.star}
          aria-hidden="true"
          style={
            {
              "--fill": `${Math.min(1, Math.max(0, value - index)) * 100}%`,
              "--delay": `${index * 44}ms`,
            } as CSSProperties
          }
        >
          <svg viewBox="0 0 24 24">
            <path d={starPath} />
          </svg>
          <svg viewBox="0 0 24 24">
            <path d={starPath} />
          </svg>
        </span>
      ))}
    </span>
  );
}

export function ScoreBar({ value, delay }: { value: number; delay?: number }) {
  return (
    <span className={styles.track} aria-hidden="true" data-animate={delay !== undefined}>
      <span style={{ "--value": value, "--delay": `${delay ?? 0}ms` } as CSSProperties} />
    </span>
  );
}
