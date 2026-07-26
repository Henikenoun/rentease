import type { Metadata } from "next";
import { PaymentsView } from "@/components/workspace/views/payments-view";

export const metadata: Metadata = { title: "Paiements" };

export default function PaymentsPage() {
  return <PaymentsView />;
}
