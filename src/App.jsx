import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownWideNarrow, ArrowRight, ChevronDown, ChevronRight,
  Compass, Heart, Menu, MoonStar, Search, Sparkles, X
} from 'lucide-react';
import Petals from './components/Petals.jsx';
import MangaCard from './components/MangaCard.jsx';
import MangaReader from './components/MangaReader.jsx';
import { coverUrl, searchManga, titleOf } from './api.js';

const PAGE_SIZE = 24;
const CATEGORIES = [
  { label: 'All titles', code: '', status: '' },
  { label: 'Japanese manga', code: 'ja', status: '' },
  { label: 'Korean manhwa', code: 'ko', status: '' },
  { label: 'Chinese manhua', code: 'zh', status: '' },
  { label: 'Ongoing', code: '', status: 'ongoing' },
  { label: 'Completed', code: '', status: 'completed' },
];

function readSavedLibrary() {
  try {
    const value = JSON.parse(localStorage.getItem('nightstar-manga-saved') || '[]');
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [manga, setManga] = useState([]);
  const [saved, setSaved] = useState(readSavedLibrary);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [sort, setSort] = useState('followedCount');
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [view, setView] = useState('discover');
  const [reading, setReading] = useState(null);
  const [mobileMenu, setMobileMenu] = useState(false);
  const debounceRef = useRef(null);
  const dataRequestId = useRef(0);

  useEffect(() => {
    localStorage.setItem('nightstar-manga-saved', JSON.stringify(saved));
  }, [saved]);

  const load = useCallback(async ({ nextPage = 0, append = false } = {}) => {
    const requestId = ++dataRequestId.current;
    if (append) setLoadingMore(true);
    else {
      setLoading(true);
      setLoadingMore(false);
    }
    setError('');

    try {
      const result = await searchManga({
        title: search,
        offset: nextPage * PAGE_SIZE,
        limit: PAGE_SIZE,
        order: sort,
        originalLanguage: category.code,
        status: category.status,
      });

      if (requestId !== dataRequestId.current) return;
      const items = result.data || [];
      setManga((current) => append ? [...current, ...items] : items);
      setTotal(result.total || 0);
      setPage(nextPage);
    } catch (err) {
      if (requestId !== dataRequestId.current) return;
      setError(err.message || 'Could not load the MangaDex library.');
      if (!append) {
        setManga([]);
        setTotal(0);
      }
    } finally {
      if (requestId === dataRequestId.current) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }, [search, sort, category]);

  useEffect(() => {
    load({ nextPage: 0 });
  }, [load]);

  useEffect(() => {
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => setSearch(searchInput.trim()), 450);
    return () => clearTimeout(debounceRef.current);
  }, [searchInput]);

  const savedIds = useMemo(() => new Set(saved.map((item) => item.id)), [saved]);
  const visibleManga = useMemo(() => view === 'saved' ? saved : manga, [view, saved, manga]);
  const topManga = useMemo(() => [...manga].sort((a, b) =>
    (b.attributes?.year || 0) - (a.attributes?.year || 0)
  ).slice(0, 5), [manga]);

  const toggleSaved = (item) => {
    setSaved((current) => current.some((entry) => entry.id === item.id)
      ? current.filter((entry) => entry.id !== item.id)
      : [item, ...current]);
  };

  const selectCategory = (item) => {
    setCategory(item);
    setView('discover');
  };

  const reset = () => {
    setSearchInput('');
    setSearch('');
    setCategory(CATEGORIES[0]);
    setSort('followedCount');
    setView('discover');
  };

  const submitSearch = (event) => {
    event.preventDefault();
    clearTimeout(debounceRef.current);
    setSearch(searchInput.trim());
    setView('discover');
  };

  const sectionTitle = view === 'saved'
    ? 'Your reading list'
    : search
      ? 'Search results'
      : category.label === 'All titles'
        ? 'The manga universe'
        : category.label;

  return (
    <div className="app-shell">
      <Petals />
      <header className="topbar">
        <div className="topbar-inner">
          <a className="brand" href="#home" onClick={reset}>
            <span className="brand-mark"><MoonStar size={22} strokeWidth={1.7} /></span>
            <span className="brand-copy"><strong>Manga<span>kennel</span></strong><small>Wi3e's Kennel</small></span>
          </a>

          <form className="search-bar" onSubmit={submitSearch} role="search">
            <Search size={18} />
            <input
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search manga or manhwa..."
              aria-label="Search manga"
            />
            {searchInput && (
              <button
                type="button"
                className="clear-search"
                onClick={() => { setSearchInput(''); setSearch(''); }}
                aria-label="Clear search"
              >
                <X size={15} />
              </button>
            )}
            <kbd>ENTER</kbd>
          </form>

          <nav className={`top-links ${mobileMenu ? 'is-open' : ''}`}>
            <button className={view === 'discover' ? 'top-link active' : 'top-link'} onClick={() => setView('discover')}>Discover</button>
            <button className={view === 'saved' ? 'top-link active' : 'top-link'} onClick={() => setView('saved')}>
              Reading list <span className="saved-count">{saved.length}</span>
            </button>
          </nav>
          <button className="mobile-menu" onClick={() => setMobileMenu((value) => !value)} aria-label="Toggle menu">
            {mobileMenu ? <X /> : <Menu />}
          </button>
          <div className="profile-orb" title="Nightstar"><span>月</span></div>
        </div>
      </header>

      <main className="page-wrap" id="home">
        <section className="welcome-row">
          <div>
            <div className="eyebrow"><Sparkles size={13} /> </div>
            <h1>Just lying and <span>have fun.</span></h1>
            <p>A quiet reading corner where every chapter begins a new journey.</p>
          </div>
          <div className="welcome-note">
            <span className="note-flower">✿</span>
            <span>Turn the page<br /><b>and drift away.</b></span>
          </div>
        </section>

        <div className="dashboard-grid">
          <aside className="left-sidebar">
            <section className="side-panel explore-panel">
              <div className="panel-heading"><Compass size={16} /><span>EXPLORE</span></div>
              <button
                className={`side-nav-item ${view === 'discover' ? 'selected' : ''}`}
                onClick={() => { setView('discover'); selectCategory(CATEGORIES[0]); }}
              >
                <span className="nav-icon">✧</span> All manga <ChevronRight size={15} />
              </button>
              <button className={`side-nav-item ${view === 'saved' ? 'selected' : ''}`} onClick={() => setView('saved')}>
                <Heart size={15} /> Reading list <span className="side-count">{saved.length}</span>
              </button>
              <div className="side-divider" />
              <div className="panel-heading genre-heading"><span>ORIGIN & STATUS</span><span className="tiny-sparkle">✦</span></div>
              <div className="genre-list">
                {CATEGORIES.slice(1).map((item) => (
                  <button
                    key={item.label}
                    onClick={() => selectCategory(item)}
                    className={`genre-item ${category.label === item.label ? 'active' : ''}`}
                  >
                    <span className="genre-dot" />{item.label}
                  </button>
                ))}
              </div>
              {(category.label !== 'All titles' || search) && (
                <button className="reset-genre" onClick={reset}>Clear filters <X size={12} /></button>
              )}
            </section>

            <section className="quote-panel">
              <span className="quote-stars">✦　·　✧</span>
              <p>“A story is a little world waiting to be discovered.”</p>
              <small>— A QUIET REMINDER</small>
              <span className="quote-sakura">❀</span>
            </section>
          </aside>

          <section className="main-content">
            <div className="section-topline">
              <div>
                <div className="section-kicker">YOUR NEXT FAVORITE STORY</div>
                <h2>{sectionTitle}</h2>
                <p>{search ? `Searching for: “${search}”` : 'Stories worth slowing down for.'}</p>
              </div>
              <label className="sort-chip">
                <ArrowDownWideNarrow size={14} />
                <select value={sort} onChange={(event) => setSort(event.target.value)} aria-label="Sort manga">
                  <option value="followedCount">Most followed</option>
                  <option value="createdAt">Recently added</option>
                  <option value="latestUploadedChapter">Latest chapter</option>
                </select>
                <ChevronDown size={13} />
              </label>
            </div>

            <div className="filter-strip">
              {CATEGORIES.map((item) => (
                <button
                  key={item.label}
                  className={`filter-pill ${category.label === item.label ? 'chosen' : ''}`}
                  onClick={() => selectCategory(item)}
                >
                  {item.label}
                </button>
              ))}
              <span className="result-count">
                {view === 'saved'
                  ? `${saved.length} saved`
                  : total ? `${total.toLocaleString('en-US')} titles` : 'MANGA LIBRARY'}
              </span>
            </div>

            {loading && view === 'discover' ? (
              <div className="anime-grid">
                {Array.from({ length: 8 }, (_, index) => (
                  <div className="skeleton-card" key={index}>
                    <div className="skeleton-poster" /><div className="skeleton-line" /><div className="skeleton-short" />
                  </div>
                ))}
              </div>
            ) : error && view === 'discover' ? (
              <div className="state-panel error-state">
                <span className="state-icon">☾</span>
                <h3>Could not connect to MangaDex</h3>
                <p>{error}</p>
                <button className="primary-button" onClick={() => load({ nextPage: 0 })}>Try again <ArrowRight size={15} /></button>
              </div>
            ) : visibleManga.length ? (
              <>
                <div className="anime-grid">
                  {visibleManga.map((item) => (
                    <MangaCard
                      key={item.id}
                      manga={item}
                      saved={savedIds.has(item.id)}
                      onToggleSave={toggleSaved}
                      onOpen={setReading}
                    />
                  ))}
                </div>
                {view === 'discover' && manga.length < total && (
                  <button className="load-more" onClick={() => load({ nextPage: page + 1, append: true })} disabled={loadingMore}>
                    {loadingMore ? <span className="spinner" /> : <>Load more <ChevronDown size={16} /></>}
                  </button>
                )}
              </>
            ) : (
              <div className="state-panel">
                <span className="state-icon">❀</span>
                <h3>{view === 'saved' ? 'Your reading list is empty' : 'No matching manga found'}</h3>
                <p>
                  {view === 'saved'
                    ? 'Save manga with the bookmark icon on any cover.'
                    : 'Try another title or remove one of the filters.'}
                </p>
                <button className="text-button" onClick={reset}>Explore the library <ArrowRight size={14} /></button>
              </div>
            )}

            <div className="api-credit">
              MANGA METADATA AND READING SOURCE PROVIDED BY <a href="https://mangadex.org/" target="_blank" rel="noreferrer">MangaDex</a> <span>✦</span>
            </div>
          </section>

          <aside className="right-sidebar">
            <section className="season-card">
              <div className="season-orbit orbit-a" /><div className="season-orbit orbit-b" />
              <span className="season-label">READING SPOTLIGHT</span>
              <div className="season-art"><span>書</span><i>✿</i></div>
              <h3>One chapter<br /><em>one new world.</em></h3>
              <p>Take a little time for the stories you love.</p>
              <button onClick={reset}>Explore now <ArrowRight size={14} /></button>
            </section>

            <section className="ranking-panel">
              <div className="ranking-title">
                <div><span className="section-kicker">RECENT DISCOVERIES</span><h3>Worth a look</h3></div>
                <span className="ranking-star">✦</span>
              </div>
              <div className="ranking-list">
                {topManga.map((item, index) => {
                  const image = coverUrl(item, 256);
                  return (
                    <button className="ranking-item" type="button" onClick={() => setReading(item)} key={item.id}>
                      <span className="rank-number">{String(index + 1).padStart(2, '0')}</span>
                      {image ? <img src={image} alt="" loading="lazy" /> : <span className="ranking-placeholder">書</span>}
                      <span className="rank-copy">
                        <b>{titleOf(item)}</b>
                        <small>{item.attributes?.year || '—'} · {item.attributes?.status || 'Manga'}</small>
                      </span>
                    </button>
                  );
                })}
                {!topManga.length && <div className="ranking-empty">Waiting for manga data…</div>}
              </div>
            </section>

            <section className="mini-note">
              <span>✧</span>
              <div>
                <b>Your little corner</b>
                <p>{saved.length ? `You have saved ${saved.length} manga.` : 'Save stories you want to read later.'}</p>
              </div>
            </section>
          </aside>
        </div>

        {reading && <MangaReader key={reading.id} manga={reading} onClose={() => setReading(null)} />}

        <footer className="footer">
          <span>© 2026 NIGHTSTAR MANGA GARDEN</span>
          <span>MADE WITH <b>✿</b> & A LITTLE MAGIC</span>
          <a href="https://mangadex.org/" target="_blank" rel="noreferrer">POWERED BY MANGADEX</a>
        </footer>
      </main>
    </div>
  );
}
