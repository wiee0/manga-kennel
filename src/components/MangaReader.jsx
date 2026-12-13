import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft, BookOpen, ChevronDown, ChevronLeft, ChevronRight,
  Languages, List, LoaderCircle, X
} from 'lucide-react';
import {
  authorOf, chapterPageUrls, coverUrl, descriptionOf, getChapterLanguageStats,
  getChapterPages, getChapters, getManga, relationName, titleOf
} from '../api.js';
import { belongsToManga, chapterLabel, dedupeChapterFeed } from '../chapter-utils.js';

const LANGUAGE_NAMES = {
  en: 'English',
  vi: 'Vietnamese',
  es: 'Spanish',
  'es-la': 'Spanish (Latin America)',
  'pt-br': 'Portuguese (Brazil)',
  'pt-pt': 'Portuguese (Portugal)',
  id: 'Indonesian',
  th: 'Thai',
  fr: 'French',
  de: 'German',
  ru: 'Russian',
  it: 'Italian',
  pl: 'Polish',
  tr: 'Turkish',
  ar: 'Arabic',
  ja: 'Japanese',
  ko: 'Korean',
  zh: 'Chinese (Simplified)',
  'zh-hk': 'Chinese (Traditional)',
  uk: 'Ukrainian',
};

const LANGUAGE_PREFERENCE = [
  'en', 'vi', 'es', 'es-la', 'pt-br', 'id', 'th', 'fr', 'de',
  'ru', 'it', 'pl', 'tr', 'ar', 'ja', 'ko', 'zh', 'zh-hk', 'uk', 'pt-pt'
];

function languageName(code) {
  return LANGUAGE_NAMES[code] || (code ? code.toUpperCase() : 'Unknown language');
}

export default function MangaReader({ manga: initialManga, onClose }) {
  const [manga, setManga] = useState(initialManga);
  const [language, setLanguage] = useState('auto');
  const [activeLanguage, setActiveLanguage] = useState('');
  const [chapterTotal, setChapterTotal] = useState(0);
  const [chapters, setChapters] = useState([]);
  const [chapter, setChapter] = useState(null);
  const [pages, setPages] = useState([]);
  const [quality, setQuality] = useState('data');
  const [loadingInfo, setLoadingInfo] = useState(true);
  const [loadingChapters, setLoadingChapters] = useState(false);
  const [loadingPages, setLoadingPages] = useState(false);
  const [showChapterList, setShowChapterList] = useState(false);
  const [error, setError] = useState('');
  const [chapterOffset, setChapterOffset] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const chapterRequestId = useRef(0);

  const loadChapterList = useCallback(async (requestedLanguage, append = false) => {
    const requestId = ++chapterRequestId.current;
    const mangaId = manga.id;
    const offset = append ? chapterOffset + 100 : 0;
    const chosenBeforeRequest = append ? (activeLanguage || language) : requestedLanguage;

    setLoadingChapters(true);
    setError('');
    if (!append) {
      setChapter(null);
      setPages([]);
      setChapters([]);
      setChapterTotal(0);
      setChapterOffset(0);
      setActiveLanguage('');
      setHasMore(false);
    }

    try {
      let chosenLanguage = chosenBeforeRequest;
      let result;

      if (!append && requestedLanguage === 'auto') {
        const { counts } = await getChapterLanguageStats(mangaId);
        if (requestId !== chapterRequestId.current) return;

        const candidates = Object.entries(counts)
          .filter(([, count]) => Number(count) > 0)
          .sort(([languageA, countA], [languageB, countB]) => {
            if (countB !== countA) return countB - countA;
            const rankA = LANGUAGE_PREFERENCE.indexOf(languageA);
            const rankB = LANGUAGE_PREFERENCE.indexOf(languageB);
            return (rankA < 0 ? 999 : rankA) - (rankB < 0 ? 999 : rankB);
          });

        // Try languages by unique chapter coverage. English wins ties.
        // A candidate is accepted only when its real feed contains chapters
        // belonging to this exact manga ID.
        result = null;
        for (const [candidateLanguage] of candidates) {
          const candidateResult = await getChapters(mangaId, candidateLanguage, 0);
          if (requestId !== chapterRequestId.current) return;

          const candidateItems = dedupeChapterFeed(candidateResult?.data || [], mangaId);
          if (candidateItems.length) {
            chosenLanguage = candidateLanguage;
            result = candidateResult;
            break;
          }
        }

        if (!result) {
          chosenLanguage = candidates[0]?.[0] || 'en';
          result = await getChapters(mangaId, chosenLanguage, 0);
        }
      } else {
        result = await getChapters(mangaId, chosenLanguage, offset);
      }

      if (requestId !== chapterRequestId.current) return;

      const rawItems = result?.data || [];
      const safeItems = dedupeChapterFeed(rawItems, mangaId);

      setActiveLanguage(chosenLanguage);
      setChapters((current) => append
        ? dedupeChapterFeed([...current, ...safeItems], mangaId)
        : safeItems);
      setChapterOffset(offset);
      setChapterTotal(Number(result?.total || 0));
      setHasMore(Number(result?.total || 0) > offset + rawItems.length);

      if (!append && safeItems.length) {
        setChapter(safeItems[0]);
      } else if (!append) {
        setChapter(null);
      }

    } catch (err) {
      if (requestId !== chapterRequestId.current) return;
      setError(err.message || 'Could not load the chapter list.');
      if (!append) {
        setChapters([]);
        setChapter(null);
        setChapterTotal(0);
        setHasMore(false);
      }
    } finally {
      if (requestId === chapterRequestId.current) setLoadingChapters(false);
    }
  }, [manga.id, chapterOffset, activeLanguage, language]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const result = await getManga(manga.id);
        if (active && result.data?.id === manga.id) setManga(result.data);
      } catch {
        // Keep the catalogue item if detail metadata is temporarily unavailable.
      } finally {
        if (active) setLoadingInfo(false);
      }
    })();

    loadChapterList('auto', false);
    return () => {
      active = false;
      chapterRequestId.current += 1;
    };
  }, [manga.id]); // MangaReader is keyed by manga ID by its parent.

  useEffect(() => {
    let active = true;
    const selectedChapter = chapter;

    setPages([]);
    setLoadingPages(false);

    if (!selectedChapter?.id) return undefined;

    // A feed entry must be explicitly linked to the manga whose reader is open.
    if (selectedChapter.__mangaId !== manga.id || !belongsToManga(selectedChapter, manga.id)) {
      setError('Chapter/manga mismatch was blocked. Reopen the chapter list.');
      setChapter(null);
      return undefined;
    }

    setLoadingPages(true);
    setError('');

    getChapterPages(selectedChapter.id)
      .then((manifest) => {
        if (!active) return;
        const urls = chapterPageUrls(manifest, quality);
        setPages(urls);
        if (!urls.length) setError('MangaDex returned no page images for this chapter.');
      })
      .catch((err) => {
        if (!active) return;
        setPages([]);
        setError(err.message || 'Could not load this chapter.');
      })
      .finally(() => {
        if (active) setLoadingPages(false);
      });

    return () => { active = false; };
  }, [chapter?.id, manga.id, quality]);

  const currentIndex = useMemo(
    () => chapters.findIndex((item) => item.id === chapter?.id),
    [chapters, chapter?.id]
  );

  const selectChapter = (next) => {
    if (!next || next.__mangaId !== manga.id || !belongsToManga(next, manga.id)) {
      setError('That chapter does not belong to the selected manga.');
      return;
    }
    setPages([]);
    setChapter(next);
    setShowChapterList(false);
    document.querySelector('.reader-main')?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const moveChapter = (direction) => {
    const next = chapters[currentIndex + direction];
    if (next) selectChapter(next);
  };

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') onClose();
      if (event.key === 'ArrowLeft') moveChapter(-1);
      if (event.key === 'ArrowRight') moveChapter(1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [chapters, currentIndex, onClose]);

  const author = authorOf(manga);
  const synopsis = descriptionOf(manga);
  const attrs = manga.attributes || {};
  const activeLanguageName = activeLanguage ? languageName(activeLanguage) : 'Detecting language';

  return (
    <div className="manga-reader-overlay" role="dialog" aria-modal="true" aria-label={`Read ${titleOf(manga)}`}>
      <header className="reader-topbar">
        <button className="reader-icon-button" onClick={onClose} aria-label="Close reader"><X size={19} /></button>
        <div className="reader-book-title">
          <strong>{titleOf(manga)}</strong>
          <span>{chapter ? chapterLabel(chapter) : 'Select a chapter to start reading'}</span>
        </div>
        <div className="reader-tools">
          <label className="reader-select-label"><Languages size={15} />
            <select value={language} onChange={(event) => {
              const next = event.target.value;
              setLanguage(next);
              loadChapterList(next, false);
            }} aria-label="Chapter language">
              <option value="auto">Auto · most chapters</option>
              <option value="en">English</option>
              <option value="vi">Vietnamese</option>
              <option value="es">Spanish</option>
              <option value="es-la">Spanish (Latin America)</option>
              <option value="pt-br">Portuguese (Brazil)</option>
              <option value="id">Indonesian</option>
              <option value="th">Thai</option>
              <option value="fr">French</option>
              <option value="de">German</option>
              <option value="ru">Russian</option>
              <option value="ja">Japanese</option>
              <option value="ko">Korean</option>
              <option value="zh">Chinese (Simplified)</option>
              <option value="zh-hk">Chinese (Traditional)</option>
            </select>
          </label>
          <button className="reader-icon-button" onClick={() => setShowChapterList((value) => !value)} aria-label="Toggle chapter list"><List size={18} /></button>
          <button className="reader-icon-button" onClick={onClose} aria-label="Exit reader"><ArrowLeft size={18} /></button>
        </div>
      </header>

      <div className="reader-body">
        <aside className={`reader-sidebar ${showChapterList ? 'open' : ''}`}>
          <div className="reader-sidebar-top">
            <div className="reader-cover">
              {coverUrl(manga, 256) ? <img src={coverUrl(manga, 256)} alt="" /> : <span>書</span>}
            </div>
            <div>
              <b>{titleOf(manga)}</b>
              <small>{author}</small>
              <small>{attrs.status || 'Unknown status'} · {attrs.year || '—'}</small>
            </div>
          </div>
          <p className="reader-synopsis">{synopsis}</p>
          <div className="reader-chapter-heading">
            <b>Chapter list</b>
            <span>{chapterTotal ? `${chapters.length} loaded · ${activeLanguageName}` : activeLanguageName}</span>
          </div>
          {loadingChapters && !chapters.length ? (
            <div className="reader-loading"><LoaderCircle className="spin" /> Loading chapters...</div>
          ) : (
            <div className="reader-chapter-list">
              {chapters.map((item) => (
                <button key={item.id} className={chapter?.id === item.id ? 'active' : ''} onClick={() => selectChapter(item)}>
                  <span>{chapterLabel(item)}</span>
                  <small>{relationName(item, 'scanlation_group') || 'Scanlation group not listed'}</small>
                </button>
              ))}
              {hasMore && (
                <button className="reader-load-more" disabled={loadingChapters} onClick={() => loadChapterList(language, true)}>
                  {loadingChapters ? 'Loading…' : 'Load more chapters'}
                </button>
              )}
              {!chapters.length && !loadingChapters && (
                <p className="reader-empty">
                  {error || (language === 'auto'
                    ? 'No public chapters were found in the available languages for this manga.'
                    : `No public ${languageName(activeLanguage || language)} chapters were found. Try Auto or choose another language.`)}
                </p>
              )}
            </div>
          )}
        </aside>

        <main className="reader-main">
          <div className="reader-page-toolbar">
            <div className="reader-page-heading"><BookOpen size={15} /><span>{chapter ? chapterLabel(chapter) : 'Manga details'}</span></div>
            <div className="reader-page-actions">
              <button className={quality === 'data' ? 'selected' : ''} onClick={() => setQuality('data')}>HD</button>
              <button className={quality === 'data-saver' ? 'selected' : ''} onClick={() => setQuality('data-saver')}>Data saver</button>
            </div>
          </div>

          {loadingPages ? (
            <div className="reader-state"><LoaderCircle className="spin" size={28} /><span>Loading chapter pages…</span></div>
          ) : pages.length ? (
            <div className="reader-pages">
              {pages.map((src, index) => (
                <img key={`${chapter.id}-${index}`} src={src} alt={`Page ${index + 1}`} loading={index < 3 ? 'eager' : 'lazy'} />
              ))}
              <div className="reader-end">
                <span>— END OF CHAPTER —</span>
                <div>
                  <button disabled={currentIndex <= 0} onClick={() => moveChapter(-1)}><ChevronLeft size={16} /> Previous</button>
                  <button disabled={currentIndex < 0 || currentIndex >= chapters.length - 1} onClick={() => moveChapter(1)}>Next <ChevronRight size={16} /></button>
                </div>
              </div>
            </div>
          ) : (
            <div className="reader-state">
              <BookOpen size={30} />
              <strong>{error ? 'Unable to load content' : 'Choose a chapter to read'}</strong>
              <span>{error || (loadingChapters ? 'Finding available chapters…' : 'Choose a chapter from the list on the left.')}</span>
              <button onClick={() => setShowChapterList(true)}>Open chapter list <ChevronDown size={15} /></button>
            </div>
          )}
          {error && pages.length > 0 && <div className="reader-inline-error">{error}</div>}
          <div className="mangadex-credit">
            Chapter images and metadata are provided by <a href="https://mangadex.org/" target="_blank" rel="noreferrer">MangaDex</a>.
            Please support and credit the scanlation group listed with each chapter.
          </div>
        </main>
      </div>
    </div>
  );
}

