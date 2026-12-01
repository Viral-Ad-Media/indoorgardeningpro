import type { Metadata } from "next";
import { requireCap } from "@/lib/session";
import { PostsList } from "../_components/posts-list";

export const metadata: Metadata = { title: "Pages" };

export default async function PagesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const session = await requireCap("edit_pages");
  return <PostsList type="page" params={await searchParams} session={session} />;
}
