import { notFound } from "next/navigation";
import { TopicPage } from "@/components/blog/topic-page";
import { getCategoryBySlug } from "@/lib/content";
import { applyRedirect } from "@/lib/redirects";

/**
 * Later pages of a topic hub (/plant-care/page/2/). Any other deeper old URL
 * (e.g. /category/old-name/) only exists as a redirect.
 */
export default async function DeepPath({ params }: { params: Promise<{ slug: string; rest: string[] }> }) {
  const { slug, rest } = await params;
  if (rest.length === 2 && rest[0] === "page" && /^[1-9]\d*$/.test(rest[1])) {
    const cat = await getCategoryBySlug(slug);
    if (cat) return <TopicPage cat={cat} page={Number(rest[1])} />;
  }
  await applyRedirect(`/${[slug, ...rest].join("/")}/`);
  notFound();
}
