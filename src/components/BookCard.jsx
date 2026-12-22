import { readInSuwayomi } from '../api/suwayomi.js'
import Cover from './Cover.jsx'

export default function BookCard({ manga }) {
  const categories = manga.categories?.nodes?.map((c) => c.name).filter(Boolean) ?? []

  return (
    <article className="book-card">
      <button
        type="button"
        onClick={() => readInSuwayomi(manga)}
        aria-label={`Open ${manga.title} in Suwayomi`}
      >
        <Cover key={`${manga.id}:${manga.thumbnailUrl}`} manga={manga} />
      </button>
      <div className="book-card__meta">
        <h3 className="book-card__title">{manga.title}</h3>
        {manga.author && <p className="book-card__author">{manga.author}</p>}
        <div className="book-card__footer">
          {manga.unreadCount > 0 && (
            <span className="unread-pill">{manga.unreadCount} unread</span>
          )}
          <button
            type="button"
            className="book-card__read"
            onClick={() => readInSuwayomi(manga)}
          >
            Read ↗
          </button>
        </div>
        {categories.length > 0 && (
          <p className="book-card__cats">{categories.join(' · ')}</p>
        )}
      </div>
    </article>
  )
}
