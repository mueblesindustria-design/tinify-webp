# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Commands

```bash
npm run dev      # start dev server (Turbopack)
npm run build    # production build
npm run lint     # eslint
```

No test suite exists — there are no test files or test runner configured.

## Stack

- **Next.js 16.2.9** with the App Router — see AGENTS.md warning about breaking changes
- **React 19.2.4**
- **Tailwind CSS v4** — uses `@import "tailwindcss"` syntax, not the v3 `@tailwind` directives
- **tinify** SDK (`^1.8.2`) for image compression and WebP conversion

## Architecture

Single-page app with two Route Handlers:

- `app/page.tsx` — renders `<Compressor />`, nothing else
- `app/components/Compressor.tsx` — the entire UI as a single `'use client'` component. Manages all state: API key (persisted to `localStorage`), file queue, drag-and-drop, download, and monthly usage counter
- `app/api/compress/route.ts` — POST `multipart/form-data` with `file` + `apiKey`. Sets `tinify.key` per-request, converts to WebP via `tinify.fromBuffer().convert()`, returns `{ filename, originalSize, compressedSize, savings, webpData (base64), compressionCount }`
- `app/api/usage/route.ts` — POST JSON `{ apiKey }`. Calls `tinify.validate()` to fetch `compressionCount` without consuming a compression credit. Used on key save and page load to show the monthly usage bar

The Tinify API key is **client-supplied** — the user pastes it in the UI, it gets stored in `localStorage`, and sent with every request. There is no server-side API key.

## Deployment

```bash
vercel --prod --yes   # deploy to Vercel production
```

Deployed at `tinify-webp.vercel.app`. GitHub remote: `mueblesindustria-design/tinify-webp`.

## Tailwind v4 notes

Config is zero-file — no `tailwind.config.js`. Theme tokens are declared in `globals.css` using the `@theme inline` block. PostCSS is handled by `@tailwindcss/postcss`.
