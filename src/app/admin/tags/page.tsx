import type { Metadata } from "next";
import { TermList } from "../_taxonomy/term-screens";

export const metadata: Metadata = { title: "Tags" };

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  return <TermList tax="tag" sp={await searchParams} />;
}
