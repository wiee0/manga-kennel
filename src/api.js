const API = '/.netlify/functions/mangadex';

async function request(params) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    if (key.endsWith('[]')) {
      for (const item of (Array.isArray(value) ? value : String(value).split(','))) {
        if (item !== '') query.append(key, item);
      }
    } else {
      query.set(key, String(value));
    }
  }

  const response = await fetch(`${API}?${query.toString()}`);
  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    const detail = payload.errors?.map((item) => item.detail).filter(Boolean).join('; ');
    throw new Error(detail || payload.error || `MangaDex returned HTTP ${response.status}.`);
  }
  return payload;
}

export async function searchManga({
  title = '', offset = 0, limit = 24, order = 'followedCount',
  originalLanguage = '', status = ''
} = {}) {
  return request({
    route: '/manga',
    title,
    limit,
    offset,
    'order[followedCount]': order === 'followedCount' ? 'desc' : undefined,
    'order[createdAt]': order === 'createdAt' ? 'desc' : undefined,
    'order[latestUploadedChapter]': order === 'latestUploadedChapter' ? 'desc' : undefined,
    'originalLanguage[]': originalLanguage || undefined,
    'status[]': status || undefined,
    'includes[]': ['cover_art', 'author', 'artist'],
    'contentRating[]': ['safe', 'suggestive'],
  });
}

export async function getManga(id) {
  return request({
    route: `/manga/${encodeURIComponent(id)}`,
    'includes[]': ['cover_art', 'author', 'artist'],
  });
}

/*
 * Use MangaDex Aggregate to compare unique chapter numbers per language.
 * A normal feed total can be inflated by multiple scanlation groups uploading
 * the same numbered chapter, so it is not a reliable coverage metric.
 */
const LANGUAGE_PROBE = [
  'en', 'vi', 'es', 'es-la', 'pt-br', 'pt-pt', 'id', 'th',
  'fr', 'de', 'ru', 'it', 'pl', 'tr', 'ar', 'ja', 'ko', 'zh', 'zh-hk', 'uk',
];

const languageStatsCache = new Map();

export async function getChapterLanguageStats(mangaId) {
  if (languageStatsCache.has(mangaId)) {
    return languageStatsCache.get(mangaId);
  }

  const task = (async () => {
    const counts = {};
    let successfulProbes = 0;
    const batchSize = 4;

    for (let index = 0; index < LANGUAGE_PROBE.length; index += batchSize) {
      const batch = LANGUAGE_PROBE.slice(index, index + batchSize);
      const results = await Promise.all(batch.map(async (language) => {
        try {
          const result = await request({
            route: `/manga/${encodeURIComponent(mangaId)}/aggregate`,
            'translatedLanguage[]': language,
          });
          const volumes = Object.values(result.volumes || {});
          const uniqueChapters = volumes.reduce(
            (total, volume) => total + Object.keys(volume.chapters || {}).length,
            0
          );
          return [language, uniqueChapters, true];
        } catch {
          return [language, 0, false];
        }
      }));

      for (const [language, count, succeeded] of results) {
        counts[language] = count;
        if (succeeded) successfulProbes += 1;
      }
    }

    if (!successfulProbes) {
      throw new Error('MangaDex language availability could not be checked. Please retry.');
    }
    return { counts };
  })();

  languageStatsCache.set(mangaId, task);
  try {
    return await task;
  } catch (error) {
    languageStatsCache.delete(mangaId);
    throw error;
  }
}

export async function getChapters(mangaId, language = 'en', offset = 0) {
  if (!mangaId) throw new Error('Missing manga ID. Chapter requests were stopped to prevent cross-series results.');

  return request({
    route: `/manga/${encodeURIComponent(mangaId)}/feed`,
    limit: 100,
    offset,
    'translatedLanguage[]': language || undefined,
    'order[volume]': 'asc',
    'order[chapter]': 'asc',
    'includes[]': ['scanlation_group', 'uploader'],
    'contentRating[]': ['safe', 'suggestive'],
    includeFutureUpdates: 0,
  });
}

export async function getChapterPages(chapterId) {
  if (!chapterId) throw new Error('Missing chapter ID.');
  const result = await request({
    route: `/at-home/server/${encodeURIComponent(chapterId)}`,
    forcePort443: 'true',
  });
  if (!result?.chapter?.hash || !result?.baseUrl) {
    throw new Error('MangaDex did not return a valid page manifest for this chapter.');
  }
  return result;
}

export function imageUrl(url) {
  return `${API}?image=${encodeURIComponent(url)}`;
}

export function coverUrl(manga, size = 512) {
  const relationship = manga?.relationships?.find((item) => item.type === 'cover_art');
  const filename = relationship?.attributes?.fileName;
  return filename
    ? imageUrl(`https://uploads.mangadex.org/covers/${manga.id}/${filename}.${size === 256 ? '256' : '512'}.jpg`)
    : '';
}

export function chapterPageUrls(manifest, quality = 'data') {
  if (!manifest?.baseUrl || !manifest?.chapter?.hash) return [];

  const standard = manifest.chapter.data || [];
  const compressed = manifest.chapter.dataSaver || [];
  const useSaver = quality === 'data-saver' && compressed.length > 0;
  const files = useSaver ? compressed : standard;
  const folder = useSaver ? 'data-saver' : 'data';

  // Keep MangaDex's file order exactly; sorting filenames can scramble page order.
  return files.map((filename) =>
    imageUrl(`${manifest.baseUrl}/${folder}/${manifest.chapter.hash}/${filename}`)
  );
}

export function titleOf(manga) {
  const titles = manga?.attributes?.title || {};
  return titles.en || titles['ja-ro'] || titles.ja || titles.vi || titles['ko-ro']
    || Object.values(titles)[0] || 'Untitled manga';
}

export function descriptionOf(manga) {
  const descriptions = manga?.attributes?.description || {};
  return descriptions.en || descriptions.vi || Object.values(descriptions)[0]
    || 'No synopsis is available.';
}

export function authorOf(manga) {
  return manga?.relationships
    ?.filter((item) => item.type === 'author' || item.type === 'artist')
    .map((item) => item.attributes?.name)
    .filter(Boolean)
    .join(', ') || 'Not listed';
}

export function relationName(entity, type) {
  const relationship = entity?.relationships?.find((item) => item.type === type);
  return relationship?.attributes?.name || relationship?.attributes?.username || '';
}
