export const topics = [
  "Applications",
  "AI",
  "Model",
  "Infrastructure",
  "Codex",
] as const;
export type Topic = (typeof topics)[number];

export function topicUrl(topic?: Topic) {
  return topic ? `/writing/topic/${topic.toLowerCase()}/` : "/writing/";
}
