import { readInSuwayomi } from '../api/suwayomi.js'
import { normalizeUnread } from '../utils/stats.js'
import Cover from './Cover.jsx'

function categoryLabel(name) {
  return name.toUpperCase() === 'DEFAULT' ? 'Active' : name
}

export default function BookCard({ manga, rating, onOpen }) {
  const categories = manga.categories?.nodes?.map((c) => c.name).filter(Boolean) ?? []
  const author = manga.author || manga.artist || 'Unknown author'
  const status = categories.length > 0 ? categories.map(categoryLabel).join(' · ') : 'Active'
  const unreadCount = normalizeUnread(manga.unreadCount)

  return (
    <article className="book-card">
      <button
        type="button"
        className="cover-frame book-card__cover"
        onClick={() => onOpen?.(manga)}
        aria-label={`Open details for ${manga.title}`}
      >
        <Cover key={`${manga.id}:${manga.thumbnailUrl}`} manga={manga} />
      </button>
      <h3 className="book-card__title" title={manga.title}>
        <button
          type="button"
          className="book-card__title-btn"
          title={manga.title}
          onClick={() => onOpen?.(manga)}
        >
          {manga.title}
        </button>
      </h3>
      <div className="book-card__meta">
        <p className="book-card__author" title={author}>
          {author}
        </p>
        <span className="book-card__status" title={status}>
          {status}
        </span>
      </div>
      <div className="book-card__footer">
        {unreadCount > 0 && (
          <span
            className="unread-pill"
            title={`${unreadCount.toLocaleString('en-US')} unread chapters`}
          >
            {unreadCount.toLocaleString('en-US')} unread
          </span>
        )}
        {rating ? (
          <span className="rating-chip" title={`Your rating: ${rating}/10`}>
            ★ {rating}/10
          </span>
        ) : null}
        <button
          type="button"
          className="book-card__read"
          onClick={() => readInSuwayomi(manga)}
        >
          Read ↗
        </button>
      </div>
    </article>
  )
}
