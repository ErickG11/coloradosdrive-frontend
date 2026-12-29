"use client";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils/cn";

const TONES = {
  info: "border-status-info",
  success: "border-status-success",
  warning: "border-status-warning",
  error: "border-status-error",
} as const;

/** Cada estado dice qué pasó y qué hacer ahora. */
export function PaymentStatus({
  tone,
  title,
  next,
  reference,
  children,
}: {
  tone: keyof typeof TONES;
  title: string;
  next: ReactNode;
  reference?: string;
  children?: ReactNode;
}) {
  return (
    <div className={cn("border-l-4 pl-4", TONES[tone])}>
      <div role={tone === "error" || tone === "warning" ? "alert" : "status"}>
        <h3 className="font-display text-lg font-semibold">{title}</h3>
        <p className="mt-1 text-sm text-text-secondary">{next}</p>
      </div>
      {reference ? <CopyReference value={reference} /> : null}
      {children}
    </div>
  );
}

function CopyReference({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-text-secondary">
      <span className="break-all">Referencia: {value}</span>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => {
          void navigator.clipboard?.writeText(value).then(() => setCopied(true));
        }}
      >
        {copied ? "Copiada" : "Copiar"}
      </Button>
    </p>
  );
}
