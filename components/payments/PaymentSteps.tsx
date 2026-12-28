import styles from "./payments.module.css";

const LABELS = ["Horario", "Pago", "Confirmación"];

export function PaymentSteps({
  current,
  onSchedule,
}: {
  /** 1 = pago, 2 = confirmación. */
  current: 1 | 2;
  onSchedule?: () => void;
}) {
  return (
    <nav aria-label="Pasos del pago">
      <ol className={styles.steps}>
        {LABELS.map((label, index) => (
          <li
            key={label}
            data-state={index < current ? "done" : index === current ? "current" : "next"}
            aria-current={index === current ? "step" : undefined}
          >
            {index === 0 && current === 1 && onSchedule ? (
              <button type="button" className={styles.stepButton} onClick={onSchedule}>
                {label}
              </button>
            ) : (
              label
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
