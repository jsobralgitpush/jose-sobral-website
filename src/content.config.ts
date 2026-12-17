import { topics } from "./topics";
import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

export const collections = {
  articles: defineCollection({
    loader: glob({ pattern: "**/*.md", base: "./src/content/articles" }),
    schema: z.object({
      title: z.string(),
      date: z.coerce.date(),
      lang: z.string().default("en"),
      book: z
        .object({
          title: z.string().min(1),
          authors: z.string().min(1),
          summary: z.string().min(1),
        })
        .optional(),
      source: z.url().optional(),
      topic: z.string().optional(),
      topics: z.array(z.enum(topics)).default([]),
    }),
  }),
};
