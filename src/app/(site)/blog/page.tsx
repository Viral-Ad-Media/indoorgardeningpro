import type { Metadata } from "next";
import { BlogIndex } from "@/components/blog/blog-index";
import { listPostsForIndex, topicsWithCounts } from "@/lib/content";

export const metadata: Metadata = {
  title: "The Grow Journal: All Indoor Gardening Guides",
  description: "Every indoor gardening guide on Indoor Gardening Pro: houseplants, herbs, grow lights, soil, watering and hydroponics.",
  alternates: { canonical: "/blog/" },
};

export default async function BlogPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const page = Math.max(1, Number((await searchParams).page) || 1);
  const [{ rows, pages, total }, topics] = await Promise.all([listPostsForIndex({ page }), topicsWithCounts()]);
  return <BlogIndex rows={rows} page={page} pages={pages} total={total} topics={topics} />;
}
