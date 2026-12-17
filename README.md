# José Sobral

Personal portfolio and articles built with Astro. The site generates static HTML, including a dedicated page for each writing topic.

## Local development

Use the Node.js version in `.nvmrc`, then run `npm ci` and `npm run dev`. To check the production site, run `npm run build` followed by `npm run preview`.

## Writing

Add Markdown files under `src/content/articles/`. Each filename becomes an article slug. Use the following front matter and choose topics from `src/topics.ts`.

```yaml
---
title: "An example article"
date: "2026-12-17"
lang: en
topics: [Applications, AI]
---
```

### Book Notes

Add a `book` section to an article’s front matter to list it under Book Notes at `/writing/#book-notes`. Topic filters still apply. Keep the article title and the book title separate. Use an English summary and set `lang` to the language of the full article.

```yaml
book:
  title: "The Art of Software Testing"
  authors: "Glenford J. Myers, Corey Sandler and Tom Badgett"
  summary: "How boundary values and coverage help uncover gaps in a test suite."
```

## Cloudflare Pages

Connect the repository with `main` as the production branch. Use the repository root, build with `npm run build`, and publish `dist`.
