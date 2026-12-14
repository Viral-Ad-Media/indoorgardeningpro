import { notFound } from "next/navigation";
import type { Category } from "@/db/schema";
import { BlogIndex } from "@/components/blog/blog-index";
import { listPostsForIndex, topicsWithCounts } from "@/lib/content";

/** A topic hub such as /plant-care/ (page 1) or /plant-care/page/2/. */
export async function TopicPage({ cat, page }: { cat: Category; page: number }) {
  const [{ rows, pages, total }, topics] = await Promise.all([
    listPostsForIndex({ categoryId: cat.id, page }),
    topicsWithCounts(),
  ]);
  if (page > pages) notFound();
  return <BlogIndex rows={rows} page={page} pages={pages} total={total} topics={topics} topic={cat} />;
}
