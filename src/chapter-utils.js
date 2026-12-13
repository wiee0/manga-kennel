export function chapterMangaIds(chapter) {
  return (chapter?.relationships || [])
    .filter((relationship) => relationship.type === 'manga')
    .map((relationship) => relationship.id);
}

export function belongsToManga(chapter, mangaId) {
  // Feed entries must explicitly point to the manga currently being read.
  return Boolean(mangaId) && chapterMangaIds(chapter).includes(mangaId);
}

function timestampOf(chapter) {
  const value = chapter?.attributes?.readableAt
    || chapter?.attributes?.publishAt
    || chapter?.attributes?.updatedAt
    || chapter?.attributes?.createdAt
    || '';
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function dedupeChapterFeed(items, mangaId) {
  const grouped = new Map();

  for (const item of items || []) {
    if (!item?.id || !belongsToManga(item, mangaId)) continue;

    const attrs = item.attributes || {};
    const language = attrs.translatedLanguage || '';
    const volume = attrs.volume ?? '';
    const chapterNumber = attrs.chapter;

    // Different groups may upload the same numbered chapter. Keep one entry
    // for each volume/chapter/language and prefer the most recent readable one.
    // Unnumbered one-shots remain distinct records.
    const key = chapterNumber === null || chapterNumber === undefined || chapterNumber === ''
      ? `${language}|oneshot|${attrs.title || item.id}|${item.id}`
      : `${language}|${volume}|${String(chapterNumber).trim()}`;

    const current = grouped.get(key);
    if (!current || timestampOf(item) > timestampOf(current)) {
      grouped.set(key, { ...item, __mangaId: mangaId });
    }
  }

  // Preserve MangaDex's volume/chapter ascending order. Never sort labels
  // lexically because "Chapter 10" would otherwise appear before "Chapter 2".
  return [...grouped.values()];
}

export function chapterLabel(chapter) {
  const attrs = chapter?.attributes || {};
  const hasNumber = attrs.chapter !== null && attrs.chapter !== undefined && attrs.chapter !== '';
  const number = hasNumber ? `Chapter ${attrs.chapter}` : (attrs.title || 'Extra / One-shot');
  const volume = attrs.volume ? ` · Vol. ${attrs.volume}` : '';
  const titleText = typeof attrs.title === 'string' ? attrs.title.trim() : '';
  const titleIsRedundant = hasNumber
    && titleText.toLowerCase() === `chapter ${attrs.chapter}`.toLowerCase();
  const title = titleText && hasNumber && !titleIsRedundant ? ` — ${titleText}` : '';
  return `${number}${title}${volume}`;
}
