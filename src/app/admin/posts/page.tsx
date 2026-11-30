import type { Metadata } from "next";
import { requireCap } from "@/lib/session";
import { PostsList } from "../_components/posts-list";

export const metadata: Metadata = { title: "Posts" };

export default async function PostsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const session = await requireCap("edit_posts");
  return <PostsList type="post" params={await searchParams} session={session} />;
}
