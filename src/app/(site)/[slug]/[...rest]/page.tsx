import { notFound } from "next/navigation";
import { applyRedirect } from "@/lib/redirects";

/** Deeper old URLs (e.g. /category/old-name/) only exist as redirects. */
export default async function DeepPath({ params }: { params: Promise<{ slug: string; rest: string[] }> }) {
  const { slug, rest } = await params;
  await applyRedirect(`/${[slug, ...rest].join("/")}/`);
  notFound();
}
