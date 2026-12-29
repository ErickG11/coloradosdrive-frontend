"use client";
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { DayPicker } from "react-day-picker";
import { es } from "react-day-picker/locale";
import { schoolToday } from "@/lib/utils/birthDate";
import { dateKey, isDateKey, toDate } from "./dateValue";
import styles from "./date.module.css";

// Fecha imposible como «hoy»: así el calendario no marca ni anuncia el día actual.
const NO_TODAY = new Date(1800, 0, 1);

export function CalendarPopover({
  anchor,
  label,
  value,
  min,
  max,
  blocked,
  rangeStart,
  rangeEnd,
  onPick,
  onClose,
}: {
  anchor: RefObject<HTMLElement | null>;
  label: string;
  value: string;
  min?: string;
  max?: string;
  blocked: (value: string) => boolean;
  rangeStart?: string;
  rangeEnd?: string;
  onPick: (value: string) => void;
  onClose: () => void;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const today = schoolToday();
  const initial = [value, rangeStart, rangeEnd, today].find((v) => v && isDateKey(v))!;
  const clamped = min && initial < min ? min : max && initial > max ? max : initial;
  const [month, setMonth] = useState(() => toDate(value && isDateKey(value) ? value : clamped));
  const year = Number(today.slice(0, 4));
  const start = isDateKey(rangeStart ?? "") ? rangeStart! : "";
  const end = isDateKey(rangeEnd ?? "") ? rangeEnd! : "";

  useLayoutEffect(() => {
    const element = panel.current;
    if (!element) return;
    // Capa superior del navegador: no lo recorta ningún panel ni queda bajo un diálogo.
    element.showPopover?.();
    const place = () => {
      const rect = anchor.current?.getBoundingClientRect();
      if (!rect) return;
      const { offsetWidth: width, offsetHeight: height } = element;
      const below = rect.bottom + 4;
      const top =
        below + height > window.innerHeight - 8 ? Math.max(8, rect.top - height - 4) : below;
      element.style.left = `${Math.max(8, Math.min(rect.left, window.innerWidth - width - 8))}px`;
      element.style.top = `${top}px`;
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [anchor, month]);

  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  }, [onClose]);
  useEffect(() => {
    const outside = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!panel.current?.contains(target) && !anchor.current?.contains(target)) close.current();
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [anchor]);

  return (
    <div
      ref={panel}
      popover="manual"
      role="dialog"
      aria-label={`Calendario: ${label}`}
      className={styles.popover}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }}
    >
      <DayPicker
        mode="single"
        locale={es}
        autoFocus
        today={NO_TODAY}
        month={month}
        onMonthChange={setMonth}
        captionLayout="dropdown"
        startMonth={toDate(min && isDateKey(min) ? min : `${year - 110}-01-01`)}
        endMonth={toDate(max && isDateKey(max) ? max : `${year + 10}-12-31`)}
        // Sin días de otros meses: lo marcado no se repite al cambiar de mes.
        showOutsideDays={false}
        selected={isDateKey(value) ? toDate(value) : undefined}
        disabled={(date) => blocked(dateKey(date))}
        modifiers={{
          edge: (date) => [value, start, end].includes(dateKey(date)),
          between: (date) => !!start && !!end && dateKey(date) > start && dateKey(date) < end,
        }}
        modifiersClassNames={{ edge: styles.edge, between: styles.between }}
        onDayClick={(date, modifiers) => {
          if (!modifiers.disabled) onPick(dateKey(date));
        }}
        classNames={{
          caption_label: styles.captionLabel,
          months: styles.months,
          month_caption: styles.caption,
          dropdowns: styles.dropdowns,
          dropdown_root: styles.dropdownRoot,
          dropdown: styles.dropdown,
          nav: styles.nav,
          button_previous: styles.navButton,
          button_next: styles.navButton,
          month_grid: styles.grid,
          weekday: styles.weekday,
          day: styles.day,
          day_button: styles.dayButton,
          disabled: styles.disabled,
          hidden: styles.hidden,
          selected: "",
          today: "",
        }}
      />
    </div>
  );
}
