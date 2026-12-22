import { readInSuwayomi } from '../api/suwayomi.js'
import Cover from './Cover.jsx'

export default function ShelfRow({ mangas }) {
  if (mangas.length === 0) {
    return <p className="shelf-empty">Nothing waiting — your unread shelf is clear.</p>
  }

  return (
    <section className="shelf-row" aria-label="Continue reading">
      <div className="shelf">
        {mangas.map((manga) => (
          <div className="shelf-item" key={manga.id}>
            <button
              type="button"
              className="shelf-item__cover"
              aria-label={`Open ${manga.title} in Suwayomi`}
              onClick={() => readInSuwayomi(manga)}
            >
              <Cover key={`${manga.id}:${manga.thumbnailUrl}`} manga={manga} />
            </button>
            <div className="shelf-item__caption">
              <span className="shelf-item__title">{manga.title}</span>
              <span className="unread-pill">{manga.unreadCount}</span>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
