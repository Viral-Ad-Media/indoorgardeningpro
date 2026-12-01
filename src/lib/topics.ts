/**
 * Each topic gets its own accent so readers can tell guides apart at a glance.
 * Full class names are spelled out so Tailwind keeps them.
 */
export type TopicStyle = { chip: string; dot: string; soft: string; text: string; ring: string };

const STYLES: Record<string, TopicStyle> = {
  "plant-guide": {
    chip: "bg-leaf-600 text-white",
    dot: "bg-leaf-500",
    soft: "bg-leaf-50",
    text: "text-leaf-700",
    ring: "ring-leaf-200",
  },
  "plant-care": {
    chip: "bg-clay-600 text-white",
    dot: "bg-clay-500",
    soft: "bg-clay-50",
    text: "text-clay-700",
    ring: "ring-clay-200",
  },
  "green-house": {
    chip: "bg-lagoon-600 text-white",
    dot: "bg-lagoon-500",
    soft: "bg-lagoon-50",
    text: "text-lagoon-700",
    ring: "ring-lagoon-200",
  },
};

const FALLBACK: TopicStyle = {
  chip: "bg-forest text-white",
  dot: "bg-sun",
  soft: "bg-cream",
  text: "text-forest",
  ring: "ring-leaf-100",
};

export function topicStyle(slug?: string | null): TopicStyle {
  return (slug && STYLES[slug]) || FALLBACK;
}
