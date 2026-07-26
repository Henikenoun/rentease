import type { Metadata } from "next";
import { AssistantChat } from "@/components/assistant/assistant-chat";

export const metadata: Metadata = { title: "Assistant RentEase" };

export default function AssistantPage() {
  return <AssistantChat />;
}
