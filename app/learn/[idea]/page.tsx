import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { IDEAS } from "../../../lib/ideas";
import { IDEA_IDS, isIdeaId } from "../../../lib/path";
import { Lesson } from "./Lesson";

type Props = Readonly<{ params: Promise<{ idea: string }> }>;

export const dynamicParams = false;
export const generateStaticParams = () => IDEA_IDS.map((idea) => ({ idea }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { idea } = await params;
  return isIdeaId(idea) ? { title: IDEAS[idea].title.en, description: IDEAS[idea].gist.en } : {};
}

export default async function LearnPage({ params }: Props) {
  const { idea } = await params;
  if (!isIdeaId(idea)) notFound();
  return <Lesson id={idea} key={idea} />;
}
