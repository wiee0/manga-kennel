# Nightstar — Manga Garden

Nightstar is a responsive React + Vite manga discovery and reading frontend built around the public MangaDex API. The interface language is English.

## Features

- MangaDex manga search with pagination.
- Sort by most followed, recently added, or latest uploaded chapter.
- Filter Japanese manga, Korean manhwa, Chinese manhua, ongoing, and completed titles.
- Local reading list stored in the browser.
- Manga details, synopsis, author/artist information, and chapter list.
- Automatic chapter-language selection based on MangaDex Aggregate unique chapter coverage. English is preferred when coverage is tied.
- Manual language selection when another translation is preferred.
- Chapter reading with original and data-saver image variants.
- Previous/next chapter navigation.
- Existing Nightstar dark-violet and Sakura visual style with responsive layout.

## Chapter-to-manga integrity

The reader uses a strict data path:

1. The open manga UUID is used in `GET /manga/{mangaId}/feed`.
2. Every feed row is checked for a `manga` relationship matching that exact UUID. Rows without a matching relationship are rejected.
3. Only one translation language is loaded into a chapter list at a time. Chapters from different languages are never merged, avoiding duplicate or confusing chapter numbering.
4. Repeated uploads of the same volume/chapter/language are collapsed to one row. The newest readable upload is preferred.
5. A selected chapter is checked against the currently open manga again before its image manifest is requested.
6. The exact chapter UUID is passed to `GET /at-home/server/{chapterId}`. Page filenames are rendered in the order returned by MangaDex; they are not re-sorted.
7. Chapter-list requests use a request sequence guard, and image requests are cancelled logically when the user changes chapters or closes the reader.

Automatic language selection compares unique volume/chapter entries from MangaDex's Aggregate endpoint, not raw upload counts. This reduces the chance that several scanlation groups uploading the same numbered chapter inflate a language's coverage. English is preferred on a tie; if the leading language returns no valid chapter rows, the next language with available coverage is tried.

## Run locally (Windows)

Requirements: Node.js 20.19+ or 22.12+.

```bash
npm install
npm run dev:netlify
```

Or double-click `start-local.bat`. Open the URL printed by Netlify CLI, usually `http://localhost:8888`.

Use `npm run dev:netlify` rather than plain `npm run dev`, because MangaDex API and image requests are routed through the Netlify Function.

## Netlify deployment

- Build command: `npm run build`
- Publish directory: `dist`
- Functions directory: `netlify/functions`
- No API key or `.env` file is required.

`netlify.toml` is already configured.

## MangaDex attribution and usage

Manga metadata and chapter images are supplied by MangaDex. Credit MangaDex and the scanlation group shown for each chapter. Respect MangaDex service limits, content availability, and takedown requests. Content may be unavailable due to language, region, group, or removal restrictions.

Official API documentation: https://api.mangadex.org
Website: https://mangadex.org/

## Integrity tests

Run the built-in Node.js tests with:

```bash
npm test
```

The suite checks manga-ID isolation, duplicate upload handling, language separation, chapter ordering, image-page ordering, and chapter label formatting.
