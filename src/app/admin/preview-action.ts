"use server";
import { renderMarkdown } from "@/lib/markdown";
import { requireCap } from "@/lib/session";

/** Renders the editor's Markdown exactly as the public site will (sanitized). */
export async function previewMarkdown(body: string) {
  await requireCap("edit_posts");
  return renderMarkdown(body.slice(0, 400_000)).html;
}
