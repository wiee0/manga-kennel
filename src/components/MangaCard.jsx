import React from 'react';
import { Bookmark, BookOpen, Heart } from 'lucide-react';
import { coverUrl, titleOf } from '../api.js';

const STATUS_LABELS = {
  ongoing: 'ONGOING',
  completed: 'COMPLETED',
  hiatus: 'ON HIATUS',
  cancelled: 'CANCELLED',
};

export default function MangaCard({ manga, saved, onToggleSave, onOpen }) {
  const title = titleOf(manga);
  const cover = coverUrl(manga, 256);
  const attrs = manga.attributes || {};
  const status = STATUS_LABELS[attrs.status] || 'MANGA';

  return (
    <article className="anime-card manga-card">
      <button className="poster-link" type="button" onClick={() => onOpen(manga)} aria-label={`Open ${title}`}>
        <div className="poster-frame">
          {cover
            ? <img src={cover} alt={`Cover of ${title}`} loading="lazy" />
            : <div className="poster-fallback">書</div>}
          <div className="poster-shade" />
          <span className="episode-badge">{status}</span>
          <span className="poster-open"><BookOpen size={16} /></span>
        </div>
      </button>

      <div className="card-title-row">
        <button className="anime-title" type="button" onClick={() => onOpen(manga)} title={title}>{title}</button>
        <button
          className={`save-button ${saved ? 'is-saved' : ''}`}
          onClick={() => onToggleSave(manga)}
          aria-label={saved ? 'Remove from reading list' : 'Add to reading list'}
        >
          {saved ? <Heart size={15} fill="currentColor" /> : <Bookmark size={15} />}
        </button>
      </div>

      <div className="card-meta">
        <span>{attrs.year || 'Year unknown'}</span>
        <span className="meta-dot" />
        <span>{attrs.originalLanguage?.toUpperCase() || 'MANGA'}</span>
      </div>
    </article>
  );
}
