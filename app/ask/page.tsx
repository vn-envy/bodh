import type { Metadata } from "next";
import { Ask } from "./Ask";

export const metadata: Metadata = { title: "Your question", description: "Type a fraction question and learn the simplest idea it stands on first." };

export default function AskPage() {
  return <Ask />;
}
