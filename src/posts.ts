import { getCollection, type CollectionEntry } from "astro:content";
export const posts = (await getCollection("articles")).sort(
  (a, b) => +b.data.date - +a.data.date,
);
export function metadata(post: CollectionEntry<"articles">) {
  const date = post.data.date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
  return (
    date +
    "  ·  " +
    Math.ceil((post.body || "").split(/\s+/).length / 220) +
    " min read"
  );
}
