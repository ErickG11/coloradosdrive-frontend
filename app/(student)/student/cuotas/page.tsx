import { StudentInstallments } from "@/components/payments/StudentInstallments";

export default function StudentInstallmentsPage() {
  return (
    <section className="min-w-0 space-y-5">
      <h1 className="font-display text-2xl font-semibold text-text-primary">Mis cuotas</h1>
      <StudentInstallments />
    </section>
  );
}
