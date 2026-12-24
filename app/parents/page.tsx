import type { Metadata } from "next";
import { Parents } from "./Parents";

export const metadata: Metadata = { title: "For parents", description: "What Bodh teaches, in what order, how it fits NCERT, and what it keeps about your child." };

export default function ParentsPage() {
  return <Parents />;
}
