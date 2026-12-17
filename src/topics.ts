export const topics = [
  "Foundations",
  "Applications",
  "AI",
  "Modern Infrastructure",
  "Codex",
] as const;
export type Topic = (typeof topics)[number];

export function topicSlug(topic: Topic) {
  return topic.toLowerCase().replaceAll(" ", "-");
}

export function topicUrl(topic?: Topic) {
  return topic ? `/writing/topic/${topicSlug(topic)}/` : "/writing/";
}
