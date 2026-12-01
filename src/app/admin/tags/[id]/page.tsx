import type { Metadata } from "next";
import { TermEdit } from "../../_taxonomy/term-screens";

export const metadata: Metadata = { title: "Edit Tags" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <TermEdit tax="tag" id={Number((await params).id) || 0} />;
}
