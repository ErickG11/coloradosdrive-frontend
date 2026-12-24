import { Card } from "@/components/ui/Card";
import { ReceiptList } from "@/components/payments/ReceiptList";

export default function StudentReceiptsPage() {
  return (
    <section className="min-w-0 space-y-5">
      <h1 className="font-display text-2xl font-semibold text-text-primary">Mis comprobantes</h1>
      <Card>
        <ReceiptList />
      </Card>
    </section>
  );
}
