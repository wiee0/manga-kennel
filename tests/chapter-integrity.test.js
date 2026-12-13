import test from 'node:test';
import assert from 'node:assert/strict';
import { dedupeChapterFeed, belongsToManga, chapterLabel } from '../src/chapter-utils.js';
import { chapterPageUrls } from '../src/api.js';

const MANGA_A = 'manga-a-uuid';
const MANGA_B = 'manga-b-uuid';

function chapter(id, mangaId, number, language = 'en', readableAt = '2026-01-01T00:00:00Z', volume = '1') {
  return {
    id,
    attributes: {
      chapter: number,
      volume,
      title: `Chapter ${number}`,
      translatedLanguage: language,
      readableAt,
    },
    relationships: [{ id: mangaId, type: 'manga' }],
  };
}

test('rejects feed rows that belong to a different manga', () => {
  const foreignChapter = chapter('foreign', MANGA_B, '1');
  assert.equal(belongsToManga(foreignChapter, MANGA_A), false);
  assert.deepEqual(dedupeChapterFeed([foreignChapter], MANGA_A), []);
});

test('collapses duplicate group uploads of the same chapter and keeps the newest readable upload', () => {
  const older = chapter('chapter-1-old', MANGA_A, '1', 'en', '2026-01-01T00:00:00Z');
  const newer = chapter('chapter-1-new', MANGA_A, '1', 'en', '2026-02-01T00:00:00Z');
  const result = dedupeChapterFeed([older, newer], MANGA_A);

  assert.equal(result.length, 1);
  assert.equal(result[0].id, 'chapter-1-new');
  assert.equal(result[0].__mangaId, MANGA_A);
});

test('keeps different languages and volumes separate', () => {
  const items = [
    chapter('english-vol1-ch1', MANGA_A, '1', 'en', '2026-01-01T00:00:00Z', '1'),
    chapter('vietnamese-vol1-ch1', MANGA_A, '1', 'vi', '2026-01-01T00:00:00Z', '1'),
    chapter('english-vol2-ch1', MANGA_A, '1', 'en', '2026-01-01T00:00:00Z', '2'),
  ];
  const result = dedupeChapterFeed(items, MANGA_A);

  assert.equal(result.length, 3);
  assert.deepEqual(result.map((item) => item.id), [
    'english-vol1-ch1',
    'vietnamese-vol1-ch1',
    'english-vol2-ch1',
  ]);
});

test('preserves MangaDex feed order rather than sorting chapter labels as strings', () => {
  const items = [
    chapter('chapter-2', MANGA_A, '2'),
    chapter('chapter-10', MANGA_A, '10'),
  ];
  const result = dedupeChapterFeed(items, MANGA_A);
  assert.deepEqual(result.map((item) => item.attributes.chapter), ['2', '10']);
});

test('keeps page filenames in the exact order returned by MangaDex', () => {
  const manifest = {
    baseUrl: 'https://cdn.mangadex.network',
    chapter: {
      hash: 'hash123',
      data: ['0003.jpg', '0001.jpg', '0002.jpg'],
      dataSaver: ['small3.jpg', 'small1.jpg', 'small2.jpg'],
    },
  };
  const urls = chapterPageUrls(manifest, 'data');
  const filenames = urls.map((value) => new URL(value, 'https://nightstar.test').searchParams.get('image').split('/').at(-1));
  assert.deepEqual(filenames, ['0003.jpg', '0001.jpg', '0002.jpg']);
});


test('chapter labels do not duplicate the generated chapter number', () => {
  const item = chapter('chapter-68', MANGA_A, '68');
  item.attributes.title = 'Chapter 68';
  item.attributes.volume = '13';
  assert.equal(chapterLabel(item), 'Chapter 68 · Vol. 13');
});
