/**
 * Rank Math style on-page SEO analysis.
 *
 * Runs in the browser (live score in the post editor) and on the server (publish
 * gate, posts list, `npm run seo:audit`), so it must stay free of Node-only code.
 *
 * The tests and their weights follow Rank Math's content analysis: the four groups
 * Basic SEO, Additional, Title Readability and Content Readability, with
 * "Focus Keyword in the SEO title" weighted heaviest. The total is scaled to 0-100.
 *
 * A second, unscored group mirrors the checks in the n8n "Validate Rank Math Content
 * Requirements" and keyword density nodes, so posts written here meet the same bar
 * as posts from the content pipeline.
 */
import { marked } from "marked";
import { expandShortcodes } from "../shortcodes";
import { isNofollowHost } from "./links";

export type SeoInput = {
  type?: "post" | "page";
  title: string;
  seoTitle?: string | null;
  seoDescription?: string | null;
  excerpt?: string | null;
  slug: string;
  /** Comma separated; the first is the primary focus keyword (rank_math_focus_keyword). */
  focusKeyword?: string | null;
  body: string; // Markdown
  featuredImage?: string | null;
  featuredImageAlt?: string | null;
  /** Primary focus keywords already used by other posts (for "keyword not used before"). */
  otherKeywords?: string[];
  /** Public site URL, to tell internal links from external ones. */
  siteUrl?: string;
};

export type CheckGroup = "basic" | "additional" | "title" | "readability";
export type CheckStatus = "pass" | "warn" | "fail";

export type SeoCheck = {
  id: string;
  group: CheckGroup;
  label: string;
  status: CheckStatus;
  message: string;
  weight: number;
  /** 0-1 share of the weight earned. */
  earned: number;
};

export type PipelineCheck = { id: string; label: string; passed: boolean; detail?: string };

export type SeoResult = {
  score: number;
  keyword: string;
  secondaryKeywords: string[];
  checks: SeoCheck[];
  pipeline: PipelineCheck[];
  stats: {
    words: number;
    keywordCount: number;
    density: number;
    secondaryCounts: Record<string, number>;
    internalLinks: number;
    externalLinks: number;
    dofollowExternalLinks: number;
    images: number;
    headings: number;
    longestParagraph: number;
    seoTitleLength: number;
    descriptionLength: number;
    fleschReadingEase: number;
  };
};

export const GROUP_LABELS: Record<CheckGroup, string> = {
  basic: "Basic SEO",
  additional: "Additional",
  title: "Title Readability",
  readability: "Content Readability",
};

/** Rank Math colours a score green from 80, orange from 50, red below. */
export function scoreBand(score: number | null | undefined): "good" | "ok" | "bad" | "none" {
  if (score === null || score === undefined) return "none";
  if (score >= 80) return "good";
  if (score >= 50) return "ok";
  return "bad";
}

/* ---------------------------------------------------------------- helpers */

const ENTITIES: Record<string, string> = {
  nbsp: " ", amp: "&", quot: '"', apos: "'", "#39": "'", lt: "<", gt: ">",
  rsquo: "'", lsquo: "'", rdquo: '"', ldquo: '"', ndash: "-", mdash: "-", hellip: "...",
};

function decode(s: string) {
  return s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(parseInt(n, 10)))
    .replace(/&([a-z]+|#39);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? " ");
}

export function stripHtml(html: string) {
  return decode(html.replace(/<!--[\s\S]*?-->/g, " ").replace(/<[^>]+>/g, " "))
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

function normalize(s: string) {
  return s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[’‘]/g, "'")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

const WORD_RE = /[a-z0-9]+(?:['-][a-z0-9]+)*/gi;

export function countWords(text: string) {
  return (text.match(WORD_RE) ?? []).length;
}

function escapeRe(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function phraseRe(keyword: string) {
  const words = normalize(keyword).split(" ").filter(Boolean).map(escapeRe);
  return new RegExp(`(^|[^a-z0-9])${words.join("[\\s-]+")}(?=$|[^a-z0-9])`, "gi");
}

/** Exact phrase matches, case and accent insensitive (as the n8n density nodes count them). */
export function countPhrase(text: string, keyword: string) {
  if (!keyword.trim() || !text) return 0;
  return (normalize(text).match(phraseRe(keyword)) ?? []).length;
}

export function hasPhrase(text: string | null | undefined, keyword: string) {
  return countPhrase(text ?? "", keyword) > 0;
}

export function slugifyKeyword(s: string) {
  return normalize(s).replace(/&/g, " and ").replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

const STOP = new Set(["a", "an", "and", "the", "of", "for", "to", "in", "on", "with", "your", "you", "how", "is", "are", "do", "at", "by", "or"]);

export function parseKeywords(value: string | null | undefined) {
  const seen = new Set<string>();
  return String(value ?? "")
    .split(/[,;|\n]+/)
    .map((k) => k.replace(/\s+/g, " ").trim())
    .filter((k) => {
      const n = normalize(k);
      if (!n || seen.has(n)) return false;
      seen.add(n);
      return true;
    });
}

function syllables(word: string) {
  const w = word.toLowerCase().replace(/[^a-z]/g, "");
  if (w.length <= 3) return 1;
  const m = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "").replace(/^y/, "").match(/[aeiouy]{1,2}/g);
  return Math.max(1, m?.length ?? 1);
}

function fleschReadingEase(text: string) {
  const words = text.match(WORD_RE) ?? [];
  const sentences = Math.max(1, (text.match(/[.!?]+(\s|$)/g) ?? []).length);
  if (!words.length) return 0;
  const syl = words.reduce((n, w) => n + syllables(w), 0);
  return Math.round(206.835 - 1.015 * (words.length / sentences) - 84.6 * (syl / words.length));
}

// Rank Math checks titles against its own lists; these are the common entries.
const POWER_WORDS = new Set(
  `amazing astonishing awesome beautiful best breakthrough brilliant cheap complete critical crucial definitive easy effective
  effortless elegant essential exclusive expert extraordinary fantastic fast foolproof free fresh genius guaranteed handy healthy
  helpful hidden huge ideal incredible insider instant instantly lavish lucrative magic massive mistakes must never perfect
  powerful practical premium priceless proven quick quickly rare remarkable revealed reliable revolutionary secret secrets
  sensational shocking simple smart spectacular stunning successful superb surprising surefire thriving tips top tricks
  ultimate unbelievable unique vibrant vital wonderful worst thrive thriving easiest`
    .split(/\s+/)
    .filter(Boolean),
);

const POSITIVE = new Set(
  `best easy easiest simple perfect amazing beautiful healthy happy love lovely fresh thrive thriving success successful
  effortless great top ideal brilliant wonderful bright vibrant lush grow growing boost better rewarding delicious safe gorgeous
  fantastic proven essential smart winning`.split(/\s+/).filter(Boolean),
);
const NEGATIVE = new Set(
  `avoid mistakes mistake never worst stop kill killing dead dying fail failure problem problems wrong warning danger
  dangerous bad pests pest rot overwatering stress struggle without`.split(/\s+/).filter(Boolean),
);

/* --------------------------------------------------------------- analysis */

type ParsedContent = {
  html: string;
  text: string;
  headings: { level: number; text: string }[];
  paragraphs: string[];
  images: { src: string; alt: string }[];
  links: { href: string; rel: string }[];
};

export function parseContent(markdown: string): ParsedContent {
  const html = expandShortcodes(markdown ?? "", (md) => marked.parse(md, { async: false, gfm: true }) as string);
  const headings = [...html.matchAll(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi)].map((m) => ({
    level: Number(m[1]),
    text: stripHtml(m[2]),
  }));
  const paragraphs = [...html.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)].map((m) => stripHtml(m[1])).filter(Boolean);
  const images = [...html.matchAll(/<img\b[^>]*>/gi)].map((m) => ({
    src: m[0].match(/\bsrc="([^"]*)"/i)?.[1] ?? "",
    alt: decode(m[0].match(/\balt="([^"]*)"/i)?.[1] ?? ""),
  }));
  const links = [...html.matchAll(/<a\b([^>]*)>/gi)].map((m) => ({
    href: decode(m[1].match(/\bhref="([^"]*)"/i)?.[1] ?? ""),
    rel: (m[1].match(/\brel="([^"]*)"/i)?.[1] ?? "").toLowerCase(),
  }));
  return { html, text: stripHtml(html), headings, paragraphs, images, links };
}

function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "";
  }
}

export function analyzeSeo(input: SeoInput): SeoResult {
  const keywords = parseKeywords(input.focusKeyword);
  const keyword = keywords[0] ?? "";
  const secondary = keywords.slice(1);
  const seoTitle = (input.seoTitle?.trim() || input.title || "").trim();
  const description = (input.seoDescription?.trim() || input.excerpt?.trim() || "").trim();
  const slug = input.slug ?? "";
  const siteHost = hostOf(input.siteUrl ?? "https://www.indoorgardeningpro.com");

  const c = parseContent(input.body ?? "");
  const words = countWords(c.text);
  const kwCount = keyword ? countPhrase(c.text, keyword) : 0;
  const density = words ? (kwCount / words) * 100 : 0;

  const images = [...c.images];
  if (input.featuredImage) images.push({ src: input.featuredImage, alt: input.featuredImageAlt ?? "" });

  const internal = c.links.filter((l) => {
    if (!l.href || l.href.startsWith("#") || l.href.startsWith("mailto:")) return false;
    if (l.href.startsWith("/")) return true;
    return siteHost !== "" && hostOf(l.href) === siteHost;
  });
  const external = c.links.filter((l) => /^https?:\/\//i.test(l.href) && hostOf(l.href) !== siteHost);
  const dofollow = external.filter(
    (l) => !/(nofollow|sponsored|ugc)/.test(l.rel) && !isNofollowHost(hostOf(l.href)),
  );

  const longestParagraph = c.paragraphs.reduce((m, p) => Math.max(m, countWords(p)), 0);
  const subheadings = c.headings.filter((h) => h.level >= 2 && h.level <= 4);
  const h2Count = c.headings.filter((h) => h.level === 2).length;

  const checks: SeoCheck[] = [];
  const add = (
    id: string,
    group: CheckGroup,
    weight: number,
    label: string,
    earned: number,
    pass: string,
    fail: string,
  ) => {
    const e = Math.max(0, Math.min(1, earned));
    checks.push({ id, group, weight, label, earned: e, status: e >= 1 ? "pass" : e > 0 ? "warn" : "fail", message: e >= 1 ? pass : fail });
  };

  const has = (s: string | null | undefined) => (keyword ? hasPhrase(s, keyword) : false);

  /* Basic SEO */
  add("keywordInTitle", "basic", 36, "Focus Keyword in the SEO title", has(seoTitle) ? 1 : 0,
    "Hurray! You're using the Focus Keyword in the SEO Title.",
    "Add the Focus Keyword to the SEO title.");
  add("keywordInMetaDescription", "basic", 2, "Focus Keyword in the meta description", has(description) ? 1 : 0,
    "Focus Keyword used inside the SEO Meta Description.",
    "Add the Focus Keyword to your SEO Meta Description.");
  const kwSlug = slugifyKeyword(keyword);
  const slugTokens = new Set(slug.toLowerCase().split("-"));
  const kwTokens = kwSlug.split("-").filter((t) => t && !STOP.has(t));
  const inUrl = !!keyword && (slug.toLowerCase().includes(kwSlug) || (kwTokens.length > 0 && kwTokens.every((t) => slugTokens.has(t))));
  add("keywordInPermalink", "basic", 5, "Focus Keyword in the URL", inUrl ? 1 : 0,
    "Focus Keyword used in the URL.",
    "Use the Focus Keyword in the URL (slug).");
  const opening = c.text.slice(0, Math.max(1, Math.ceil(c.text.length * 0.1)));
  add("keywordIn10Percent", "basic", 3, "Focus Keyword at the beginning of the content", has(opening) ? 1 : 0,
    "Focus Keyword appears in the first 10% of the content.",
    "Use the Focus Keyword near the beginning of your content (first 10%).");
  add("keywordInContent", "basic", 3, "Focus Keyword in the content", kwCount > 0 ? 1 : 0,
    "Focus Keyword found in the content.",
    "Use the Focus Keyword in the content.");
  const lengthEarned = words >= 2500 ? 1 : words >= 2000 ? 0.7 : words >= 1500 ? 0.6 : words >= 1000 ? 0.4 : words >= 600 ? 0.2 : 0;
  checks.push({
    id: "lengthContent",
    group: "basic",
    weight: 8,
    label: "Content length",
    earned: lengthEarned,
    status: words >= 600 ? "pass" : "fail",
    message:
      words >= 2500
        ? `Content is ${words} words long. Good job!`
        : words >= 600
          ? `Content is ${words} words long. Longer content (2,500+) earns the full score for this test.`
          : `Content is ${words} words long. Consider using at least 600 words.`,
  });

  /* Additional */
  add("keywordInSubheadings", "additional", 3, "Focus Keyword in subheadings",
    subheadings.some((h) => has(h.text)) ? 1 : 0,
    "Focus Keyword found in the subheading(s).",
    "Use the Focus Keyword in at least one H2, H3 or H4 subheading.");
  add("keywordInImageAlt", "additional", 2, "Focus Keyword in image alt attributes",
    images.some((i) => has(i.alt)) ? 1 : 0,
    "Focus Keyword found in image alt attribute(s).",
    "Add an image with your Focus Keyword as alt text.");
  const densityEarned = !keyword ? 0 : density > 2.5 ? 0 : density >= 1 ? 1 : density >= 0.75 ? 0.66 : density >= 0.5 ? 0.33 : 0;
  add("keywordDensity", "additional", 6, "Keyword density", densityEarned,
    `Keyword Density is ${density.toFixed(2)}%, the Focus Keyword appears ${kwCount} times.`,
    density > 2.5
      ? `Keyword Density is ${density.toFixed(2)}%, which is too high. Aim for 1% to 2.5%.`
      : `Keyword Density is ${density.toFixed(2)}% (${kwCount} times). Aim for around 1% to 2.5%.`);
  const urlLength = `/${slug}/`.length;
  add("lengthPermalink", "additional", 4, "URL length", urlLength <= 75 ? 1 : 0,
    `URL is ${urlLength} characters long. Kudos!`,
    `URL is ${urlLength} characters long. Consider shortening it to 75 characters or less.`);
  add("linksHasExternals", "additional", 4, "Links to external resources", external.length > 0 ? 1 : 0,
    `You're linking to external resources (${external.length}).`,
    "Link out to external resources.");
  add("linksNotAllExternals", "additional", 2, "At least one DoFollow external link", dofollow.length > 0 ? 1 : 0,
    "At least one external link with DoFollow found in your content.",
    "Add a DoFollow link that points to an outside, authoritative source.");
  add("linksHasInternal", "additional", 5, "Internal links", internal.length > 0 ? 1 : 0,
    `You are linking to other resources on your website (${internal.length}).`,
    "Add internal links in your content.");
  const used = keyword && (input.otherKeywords ?? []).some((k) => normalize(k) === normalize(keyword));
  add("keywordNotUsed", "additional", 2, "Focus Keyword not used before", keyword && !used ? 1 : 0,
    "You haven't used this Focus Keyword before.",
    used ? "You have already used this Focus Keyword on another post." : "Set a Focus Keyword for this content.");

  /* Title readability */
  const titleNorm = normalize(seoTitle);
  const pos = keyword ? titleNorm.search(phraseRe(keyword)) : -1;
  add("titleStartWithKeyword", "title", 3, "Focus Keyword at the beginning of the SEO title",
    pos >= 0 && pos <= titleNorm.length / 2 ? 1 : 0,
    "Focus Keyword used at the beginning of SEO title.",
    "Use the Focus Keyword near the beginning of the SEO title.");
  const titleWords = titleNorm.match(/[a-z]+/g) ?? [];
  add("titleSentiment", "title", 1, "Sentiment in the title",
    titleWords.some((w) => POSITIVE.has(w) || NEGATIVE.has(w)) ? 1 : 0,
    "Your title has a positive or a negative sentiment.",
    "Your title doesn't contain a positive or a negative sentiment word.");
  add("titleHasPowerWords", "title", 1, "Power word in the title", titleWords.some((w) => POWER_WORDS.has(w)) ? 1 : 0,
    "Your title contains a power word.",
    "Add a power word (such as Easy, Essential, Proven) to the title.");
  add("titleHasNumber", "title", 1, "Number in the title", /\d/.test(seoTitle) ? 1 : 0,
    "You are using a number in your SEO title.",
    "Your SEO title doesn't contain a number.");

  /* Content readability */
  const isPage = input.type === "page";
  add("contentHasTOC", "readability", 2, "Table of contents", h2Count >= 3 || isPage ? 1 : 0,
    "A table of contents is shown for this content.",
    "Use at least three H2 sections so the article shows a table of contents.");
  add("contentHasShortParagraphs", "readability", 3, "Short paragraphs", longestParagraph <= 120 ? 1 : 0,
    "You are using short paragraphs.",
    `At least one paragraph is long (${longestParagraph} words). Keep paragraphs under 120 words.`);
  const assetEarned = images.length >= 4 ? 1 : images.length >= 2 ? 0.75 : images.length === 1 ? 0.5 : 0;
  add("contentHasAssets", "readability", 6, "Images and media", assetEarned,
    `Your content contains images (${images.length}).`,
    images.length
      ? `Your content contains ${images.length} image(s). Add a few more images or videos.`
      : "Add a few images and/or videos to make your content appealing.");

  const total = checks.reduce((n, ch) => n + ch.weight, 0);
  const earned = checks.reduce((n, ch) => n + ch.weight * ch.earned, 0);
  const score = keyword ? Math.round((earned / total) * 100) : 0;

  /* n8n content pipeline checks (not scored) */
  const secondaryCounts: Record<string, number> = {};
  for (const k of secondary) secondaryCounts[k] = countPhrase(c.text, k);
  const lastH2 = (() => {
    const i = c.html.search(/<h2\b[^>]*>(?:(?!<h2)[\s\S])*$/i);
    return i >= 0 ? stripHtml(c.html.slice(i)) : "";
  })();
  const pipeline: PipelineCheck[] = [
    { id: "no_h1_in_content", label: "No H1 inside the content (the title is the H1)", passed: !c.headings.some((h) => h.level === 1) },
    { id: "paragraph_length_ok", label: "No paragraph longer than 120 words", passed: longestParagraph <= 120, detail: `Longest: ${longestParagraph} words` },
    { id: "primary_in_conclusion", label: "Primary keyword in the final section", passed: !!keyword && hasPhrase(lastH2, keyword) },
    {
      id: "secondary_in_content",
      label: "Secondary keyword used at least twice",
      passed: secondary.length > 0 && secondary.some((k) => secondaryCounts[k] >= 2),
      detail: secondary.length ? secondary.map((k) => `${k}: ${secondaryCounts[k]}`).join(", ") : "No secondary keyword set",
    },
    {
      id: "secondary_in_subheading",
      label: "Secondary keyword in a subheading",
      passed: secondary.some((k) => subheadings.some((h) => hasPhrase(h.text, k))),
    },
    { id: "seo_title_length", label: "SEO title is 60 characters or less", passed: seoTitle.length > 0 && seoTitle.length <= 60, detail: `${seoTitle.length} characters` },
    {
      id: "meta_description_length",
      label: "Meta description is 120 to 160 characters",
      passed: description.length >= 120 && description.length <= 160,
      detail: `${description.length} characters`,
    },
  ];

  return {
    score,
    keyword,
    secondaryKeywords: secondary,
    checks,
    pipeline,
    stats: {
      words,
      keywordCount: kwCount,
      density: Number(density.toFixed(2)),
      secondaryCounts,
      internalLinks: internal.length,
      externalLinks: external.length,
      dofollowExternalLinks: dofollow.length,
      images: images.length,
      headings: subheadings.length,
      longestParagraph,
      seoTitleLength: seoTitle.length,
      descriptionLength: description.length,
      fleschReadingEase: fleschReadingEase(c.text),
    },
  };
}
