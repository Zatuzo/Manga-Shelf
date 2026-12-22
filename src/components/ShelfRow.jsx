import { useCallback, useEffect, useRef, useState } from 'react'
import { normalizeUnread } from '../utils/stats.js'
import Cover from './Cover.jsx'

export default function ShelfRow({ mangas, ratings, onOpen }) {
  const scrollerRef = useRef(null)
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(false)

  const updateScrollState = useCallback(() => {
    const el = scrollerRef.current
    if (!el) {
      setCanScrollLeft(false)
      setCanScrollRight(false)
      return
    }
    const maxScroll = el.scrollWidth - el.clientWidth
    setCanScrollLeft(el.scrollLeft > 1)
    setCanScrollRight(el.scrollLeft < maxScroll - 1)
  }, [])

  useEffect(() => {
    updateScrollState()
    const el = scrollerRef.current
    if (!el) return
    const observer =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateScrollState) : null
    observer?.observe(el)
    window.addEventListener('resize', updateScrollState)
    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', updateScrollState)
    }
  }, [mangas, updateScrollState])

  function scrollByPage(direction) {
    const el = scrollerRef.current
    if (!el) return
    el.scrollBy({ left: direction * el.clientWidth * 0.8, behavior: 'smooth' })
  }

  if (mangas.length === 0) {
    return <p className="shelf-empty">Nothing waiting — your unread shelf is clear.</p>
  }

  return (
    <section className="shelf-row" aria-label="Continue reading">
      <div className="shelf-wrap">
        <div className="shelf-scroller" ref={scrollerRef} onScroll={updateScrollState}>
          <div className="shelf-inner">
            <div className="shelf">
              {mangas.map((manga) => (
                <div className="shelf-item" key={manga.id}>
                  <button
                    type="button"
                    className="cover-frame shelf-item__cover"
                    title={manga.title}
                    aria-label={`Open details for ${manga.title}`}
                    onClick={() => onOpen?.(manga)}
                    onFocus={(event) => {
                      event.currentTarget.scrollIntoView?.({
                        block: 'nearest',
                        inline: 'nearest',
                      })
                    }}
                  >
                    <Cover key={`${manga.id}:${manga.thumbnailUrl}`} manga={manga} />
                  </button>
                </div>
              ))}
            </div>
            <div className="shelf__ledge" aria-hidden="true" />
            <div className="shelf-captions">
              {mangas.map((manga) => {
                const rating = ratings?.[manga.id]
                const unreadCount = normalizeUnread(manga.unreadCount)
                return (
                  <div className="shelf-caption" key={manga.id}>
                    <button
                      type="button"
                      className="shelf-item__title"
                      title={manga.title}
                      onClick={() => onOpen?.(manga)}
                    >
                      {manga.title}
                    </button>
                    {rating ? (
                      <span
                        className="rating-chip rating-chip--compact"
                        title={`Your rating: ${rating}/10`}
                      >
                        ★ {rating}
                      </span>
                    ) : null}
                    {unreadCount > 0 && (
                      <span
                        className="unread-pill"
                        title={`${unreadCount.toLocaleString('en-US')} unread chapters`}
                      >
                        {unreadCount.toLocaleString('en-US')}
                      </span>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        </div>
        <div
          className={`shelf-fade shelf-fade--left${canScrollLeft ? ' is-visible' : ''}`}
          aria-hidden="true"
        />
        <div
          className={`shelf-fade shelf-fade--right${canScrollRight ? ' is-visible' : ''}`}
          aria-hidden="true"
        />
        <button
          type="button"
          className={`shelf-nav shelf-nav--prev${canScrollLeft ? ' is-visible' : ''}`}
          aria-label="Scroll shelf left"
          onClick={() => scrollByPage(-1)}
          disabled={!canScrollLeft}
        >
          ‹
        </button>
        <button
          type="button"
          className={`shelf-nav shelf-nav--next${canScrollRight ? ' is-visible' : ''}`}
          aria-label="Scroll shelf right"
          onClick={() => scrollByPage(1)}
          disabled={!canScrollRight}
        >
          ›
        </button>
      </div>
    </section>
  )
}
