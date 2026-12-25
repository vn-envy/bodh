import type { Metadata } from "next";
import { Review } from "./Review";

export const metadata: Metadata = { title: "Review", description: "A few quick questions on ideas you already learned." };

export default function ReviewPage() {
  return <Review />;
}
