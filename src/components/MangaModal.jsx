import { useEffect, useMemo, useRef, useState } from 'react'
import { fetchAniListRecommendations } from '../api/anilist.js'
import { SUWAYOMI_BASE_URL } from '../api/suwayomi.js'
import { genresOf, normalizeUnread } from '../utils/stats.js'
import Cover from './Cover.jsx'

const RATING_VALUES = Array.from({ length: 10 }, (_, index) => index + 1)

const STATUS_LABELS = {
  UNKNOWN: 'Unknown',
  ONGOING: 'Ongoing',
  PUBLISHING: 'Ongoing',
  PUBLISHING_FINISHED: 'Completed',
  COMPLETED: 'Completed',
  FINISHED: 'Completed',
  HIATUS: 'On Hiatus',
  LICENSED: 'Licensed',
  CANCELLED: 'Cancelled',
  CANCELED: 'Cancelled',
}

function formatStatus(status) {
  if (!status) return 'Unknown'
  const key = String(status).trim().toUpperCase().replace(/[\s-]+/g, '_')
  if (STATUS_LABELS[key]) return STATUS_LABELS[key]
  return key
    .toLowerCase()
    .split('_')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
}

function getFocusableElements(container) {
  return Array.from(
    container.querySelectorAll(
      'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    ),
  )
}

function formatCount(value) {
  return (Number(value) || 0).toLocaleString('en-US')
}

function categoryLabel(name) {
  return name.toUpperCase() === 'DEFAULT' ? 'Active' : name
}

function categoriesOf(manga) {
  const names = manga.categories?.nodes?.map((category) => category.name).filter(Boolean) ?? []
  return names.length > 0 ? names : ['DEFAULT']
}

function sharedGenreCount(baseGenres, otherGenres) {
  let shared = 0
  for (const genre of otherGenres) {
    if (baseGenres.has(genre.toLowerCase())) shared += 1
  }
  return shared
}

function titleKey(title) {
  return typeof title === 'string' ? title.trim().toLowerCase().replace(/\s+/g, ' ') : ''
}

export default function MangaModal({
  manga,
  mangas,
  rating,
  ratings = {},
  onRate,
  onSelect,
  onClose,
}) {
  const dialogRef = useRef(null)
  const scrollRef = useRef(null)
  const titleRef = useRef(null)
  const mouseDownTargetRef = useRef(null)
  const [persistFailed, setPersistFailed] = useState(false)
  const [anilistState, setAnilistState] = useState({
    mangaId: manga.id,
    status: 'idle',
    items: [],
  })
  const genres = useMemo(() => genresOf(manga), [manga])
  const libraryByTitle = useMemo(() => {
    const map = new Map()
    for (const item of mangas) {
      const key = titleKey(item?.title)
      if (key && !map.has(key)) map.set(key, item)
    }
    return map
  }, [mangas])
  const anilistIsCurrent = String(anilistState.mangaId) === String(manga.id)
  const anilistStatus = anilistIsCurrent ? anilistState.status : 'idle'
  const anilistItems = anilistIsCurrent ? anilistState.items : []

  const similar = useMemo(() => {
    const baseGenres = new Set(genres.map((genre) => genre.toLowerCase()))
    if (baseGenres.size === 0) return []
    const ratingOf = (item) => Number(ratings?.[item.id] ?? item.rating ?? 0) || 0
    return mangas
      .filter((item) => String(item.id) !== String(manga.id))
      .map((item) => {
        const itemGenres = [...new Set(genresOf(item).map((genre) => genre.toLowerCase()))]
        return { item, shared: sharedGenreCount(baseGenres, itemGenres) }
      })
      .filter(({ shared }) => shared > 0)
      .sort(
        (a, b) =>
          b.shared - a.shared ||
          ratingOf(b.item) - ratingOf(a.item) ||
          (a.item.title ?? '').localeCompare(b.item.title ?? ''),
      )
      .slice(0, 6)
  }, [genres, manga.id, mangas, ratings])

  useEffect(() => {
    const previouslyFocused = document.activeElement
    return () => {
      if (previouslyFocused?.isConnected && typeof previouslyFocused.focus === 'function') {
        previouslyFocused.focus()
      }
    }
  }, [])

  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previousOverflow
    }
  }, [])

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
        return
      }
      if (event.key !== 'Tab') return
      const dialog = dialogRef.current
      if (!dialog) return
      const focusable = getFocusableElements(dialog)
      if (focusable.length === 0) {
        event.preventDefault()
        dialog.focus()
        return
      }
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      const activeIndex = focusable.indexOf(document.activeElement)
      if (event.shiftKey) {
        if (activeIndex <= 0) {
          event.preventDefault()
          last.focus()
        }
      } else if (activeIndex === -1 || activeIndex === focusable.length - 1) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  useEffect(() => {
    if (!persistFailed) return
    const timeout = setTimeout(() => setPersistFailed(false), 4000)
    return () => clearTimeout(timeout)
  }, [persistFailed])

  useEffect(() => {
    if (typeof scrollRef.current?.scrollTo === 'function') {
      scrollRef.current.scrollTo({ top: 0 })
    }
    titleRef.current?.focus({ preventScroll: true })
  }, [manga.id])

  function handleRate(value) {
    const saved = onRate(manga.id, value)
    setPersistFailed(saved === false)
  }

  async function loadAnilistRecs() {
    const mangaId = manga.id
    setAnilistState({ mangaId, status: 'loading', items: [] })
    const items = await fetchAniListRecommendations(manga.title)
    setAnilistState((previous) => {
      if (String(previous.mangaId) !== String(mangaId)) return previous
      if (items === null) return { mangaId, status: 'error', items: [] }
      return { mangaId, status: 'done', items }
    })
  }

  const rawAuthor = typeof manga.author === 'string' ? manga.author.trim() : ''
  const rawArtist = typeof manga.artist === 'string' ? manga.artist.trim() : ''
  const publicationLabel = formatStatus(manga.status)
  const hasPublication =
    typeof manga.status === 'string' &&
    manga.status.trim() !== '' &&
    publicationLabel !== 'Unknown'
  const unreadCount = normalizeUnread(manga.unreadCount)
  const categories = categoriesOf(manga)
  const description =
    typeof manga.description === 'string' ? manga.description.trim() : ''
  const suwayomiUrl = `${SUWAYOMI_BASE_URL}/manga/${manga.id}`
  const malUrl = `https://myanimelist.net/manga.php?q=${encodeURIComponent(manga.title ?? '')}`

  return (
    <div
      className="modal-overlay"
      onMouseDown={(event) => {
        mouseDownTargetRef.current = event.target
      }}
      onClick={(event) => {
        const startedOnBackdrop =
          mouseDownTargetRef.current === null ||
          mouseDownTargetRef.current === event.currentTarget
        mouseDownTargetRef.current = null
        if (event.target === event.currentTarget && startedOnBackdrop) onClose()
      }}
    >
      <div
        className="manga-modal-shell"
        role="dialog"
        aria-modal="true"
        aria-labelledby="manga-modal-title"
        ref={dialogRef}
        tabIndex={-1}
      >
        <button
          type="button"
          className="manga-modal__close"
          aria-label="Close manga details"
          onClick={onClose}
        >
          ×
        </button>

        <div className="manga-modal" ref={scrollRef}>
          <div className="manga-modal__top">
            <div className="cover-frame manga-modal__cover">
              <Cover key={`${manga.id}:${manga.thumbnailUrl}`} manga={manga} />
            </div>

            <div className="manga-modal__info">
              <h2
                className="manga-modal__title"
                id="manga-modal-title"
                ref={titleRef}
                tabIndex={-1}
              >
                {manga.title}
              </h2>
              <p className="manga-modal__byline">
                {!rawAuthor && !rawArtist ? (
                  <span className="manga-modal__creator-unknown">Unknown creator</span>
                ) : rawAuthor && rawArtist && rawAuthor === rawArtist ? (
                  <span title={rawAuthor}>Author &amp; Artist: {rawAuthor}</span>
                ) : (
                  <>
                    <span title={rawAuthor || undefined}>
                      Author: {rawAuthor || 'Unknown author'}
                    </span>
                    <span title={rawArtist || undefined}>
                      Artist: {rawArtist || 'Unknown artist'}
                    </span>
                  </>
                )}
              </p>

              <div className="manga-modal__meta">
                {hasPublication && (
                  <span className="manga-modal__status">
                    Publication: {publicationLabel}
                  </span>
                )}
                {unreadCount > 0 ? (
                  <span
                    className="unread-pill"
                    title={`${formatCount(unreadCount)} unread chapters`}
                  >
                    {formatCount(unreadCount)} unread
                  </span>
                ) : (
                  <span className="manga-modal__caught-up">Caught up</span>
                )}
                {categories.map((name) => (
                  <span className="manga-modal__category" key={name}>
                    Shelf: {categoryLabel(name)}
                  </span>
                ))}
              </div>

            {genres.length > 0 && (
              <div className="genre-chips" aria-label="Genres">
                {genres.map((genre) => (
                  <span className="genre-chip" key={genre}>
                    {genre}
                  </span>
                ))}
              </div>
            )}

            <div className="manga-modal__synopsis">
              <h3 className="manga-modal__label">Synopsis</h3>
              <p>{description || 'No synopsis available for this series.'}</p>
            </div>

            <div className="manga-modal__rating">
              <div className="manga-modal__rating-head">
                <h3 className="manga-modal__label">Personal Rating</h3>
                <span className="manga-modal__rating-value">
                  {rating ? `${rating}/10` : 'Not rated'}
                </span>
              </div>
              <div className="rating-scale" role="group" aria-label="Personal rating">
                {RATING_VALUES.map((value) => (
                  <button
                    key={value}
                    type="button"
                    className={rating === value ? 'rating-btn rating-btn--active' : 'rating-btn'}
                    aria-label={`Rate ${value} out of 10`}
                    aria-pressed={rating === value}
                    onClick={() => handleRate(value)}
                  >
                    {value}
                  </button>
                ))}
                <button
                  type="button"
                  className="rating-clear"
                  onClick={() => handleRate(null)}
                  disabled={!rating}
                >
                  Clear
                </button>
              </div>
              {persistFailed && (
                <p className="manga-modal__notice" role="status">
                  Couldn’t save your rating on this device.
                </p>
              )}
            </div>

            <div className="manga-modal__actions">
              <a
                className="btn-primary modal-action"
                href={suwayomiUrl}
                target="_blank"
                rel="noreferrer"
              >
                Read in Suwayomi ↗
              </a>
              <a
                className="btn-secondary modal-action"
                href={malUrl}
                target="_blank"
                rel="noreferrer"
              >
                Find on MAL ↗
              </a>
            </div>
          </div>
        </div>

        {similar.length > 0 && (
          <section className="manga-modal__similar" aria-label="More like this">
            <h3 className="manga-modal__label">More Like This</h3>
            <div className="similar-row">
              {similar.map(({ item, shared }) => (
                <button
                  key={item.id}
                  type="button"
                  className="similar-card"
                  title={item.title}
                  aria-label={`Open details for ${item.title}`}
                  onClick={() => onSelect(item.id)}
                  onFocus={(event) => {
                    event.currentTarget.scrollIntoView?.({
                      block: 'nearest',
                      inline: 'nearest',
                    })
                  }}
                >
                  <div className="cover-frame similar-card__cover">
                    <Cover key={`${item.id}:${item.thumbnailUrl}`} manga={item} />
                  </div>
                  <span className="similar-card__title" title={item.title}>
                    {item.title}
                  </span>
                  <span className="similar-card__meta">
                    {shared} shared genre{shared === 1 ? '' : 's'}
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}

        <section
          className="manga-modal__similar manga-modal__anilist"
          aria-label="External recommendations from AniList"
        >
          <div className="anilist-head">
            <h3 className="manga-modal__label">
              External Recommendations (AniList)
            </h3>
            {anilistStatus !== 'done' && (
              <button
                type="button"
                className="anilist-load"
                onClick={loadAnilistRecs}
                disabled={anilistStatus === 'loading'}
              >
                {anilistStatus === 'loading'
                  ? 'Loading AniList…'
                  : anilistStatus === 'error'
                    ? 'Retry AniList recs'
                    : 'Load AniList recs'}
              </button>
            )}
          </div>

          {anilistStatus === 'error' && (
            <p className="manga-modal__notice" role="status">
              Couldn’t load AniList recommendations. Try again in a moment.
            </p>
          )}

          {anilistStatus === 'done' && anilistItems.length === 0 && (
            <p className="manga-modal__notice">
              No AniList recommendations found for this series.
            </p>
          )}

          {anilistStatus === 'done' && anilistItems.length > 0 && (
            <div className="similar-row">
              {anilistItems.map((item) => {
                const shelfMatch =
                  libraryByTitle.get(titleKey(item.title)) ??
                  libraryByTitle.get(titleKey(item.altTitle))
                const score =
                  item.averageScore != null ? `${item.averageScore}%` : 'Unscored'
                const card = (
                  <>
                    <div className="cover-frame similar-card__cover">
                      <Cover
                        key={`anilist:${item.id}:${item.coverUrl}`}
                        manga={{ title: item.title, thumbnailUrl: item.coverUrl }}
                      />
                    </div>
                    <span className="similar-card__title" title={item.title}>
                      {item.title}
                    </span>
                    <span
                      className="similar-card__meta"
                      title={
                        item.averageScore != null
                          ? `AniList average score: ${item.averageScore}%`
                          : 'No AniList score'
                      }
                    >
                      ★ {score}
                    </span>
                    {shelfMatch && (
                      <span className="anilist-badge">On your shelf</span>
                    )}
                  </>
                )

                return shelfMatch ? (
                  <button
                    key={`anilist:${item.id ?? item.title}`}
                    type="button"
                    className="similar-card anilist-card"
                    aria-label={`Open details for ${shelfMatch.title}`}
                    onClick={() => onSelect(shelfMatch.id)}
                    onFocus={(event) => {
                      event.currentTarget.scrollIntoView?.({
                        block: 'nearest',
                        inline: 'nearest',
                      })
                    }}
                  >
                    {card}
                  </button>
                ) : (
                  <a
                    key={`anilist:${item.id ?? item.title}`}
                    className="similar-card anilist-card"
                    href={item.siteUrl}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`Open ${item.title} on AniList (new tab)`}
                    title={`Open ${item.title} on AniList`}
                  >
                    {card}
                  </a>
                )
              })}
            </div>
          )}
        </section>
        </div>
      </div>
    </div>
  )
}
