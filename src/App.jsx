import { useMemo, useState } from 'react'
import BookCard from './components/BookCard.jsx'
import Cover from './components/Cover.jsx'
import MangaModal from './components/MangaModal.jsx'
import ShelfRow from './components/ShelfRow.jsx'
import AnalyticsView from './components/AnalyticsView.jsx'
import { readInSuwayomi } from './api/suwayomi.js'
import { useSuwayomiLibrary } from './hooks/useSuwayomi.js'
import { loadRatings, saveRatings } from './utils/ratings.js'
import { normalizeUnread } from './utils/stats.js'

const QUICK_UNREAD_LIMIT = 35
const SHELF_SIZE = 14

function categoryNames(manga) {
  const names =
    manga.categories?.nodes
      ?.map((c) => c.name)
      .filter(Boolean) ?? []
  return names.length > 0 ? names : ['DEFAULT']
}

function formatCount(value) {
  return (Number(value) || 0).toLocaleString('en-US')
}

function categoryLabel(name) {
  return name.toUpperCase() === 'DEFAULT' ? 'Active' : name
}

function App() {
  const { mangas, totalCount, loading, error } = useSuwayomiLibrary()
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All')
  const [quickOnly, setQuickOnly] = useState(false)
  const [view, setView] = useState('shelf')
  const [selectedMangaId, setSelectedMangaId] = useState(null)
  const [ratings, setRatings] = useState(loadRatings)

  const categoryCounts = useMemo(() => {
    const counts = new Map()
    for (const manga of mangas) {
      for (const name of new Set(categoryNames(manga))) {
        counts.set(name, (counts.get(name) ?? 0) + 1)
      }
    }
    return counts
  }, [mangas])

  const categories = useMemo(
    () => [...categoryCounts.keys()].sort(),
    [categoryCounts],
  )

  const totalUnread = useMemo(
    () => mangas.reduce((sum, m) => sum + normalizeUnread(m.unreadCount), 0),
    [mangas],
  )

  const visibleMangas = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return mangas.filter((manga) => {
      if (category !== 'All' && !categoryNames(manga).includes(category)) return false
      if (!needle) return true
      return (
        manga.title?.toLowerCase().includes(needle) ||
        manga.author?.toLowerCase().includes(needle)
      )
    })
  }, [mangas, category, query])

  const shelfMangas = useMemo(
    () =>
      visibleMangas
        .filter((m) => normalizeUnread(m.unreadCount) > 0)
        .sort(
          (a, b) =>
            normalizeUnread(b.unreadCount) - normalizeUnread(a.unreadCount),
        )
        .slice(0, SHELF_SIZE),
    [visibleMangas],
  )

  const pickPool = useMemo(
    () =>
      mangas.filter((m) => {
        const unread = normalizeUnread(m.unreadCount)
        return unread > 0 && (!quickOnly || unread < QUICK_UNREAD_LIMIT)
      }),
    [mangas, quickOnly],
  )

  const [pickId, setPickId] = useState(null)
  const picked = useMemo(() => {
    if (pickPool.length === 0) return null
    return pickPool.find((m) => m.id === pickId) ?? pickPool[0]
  }, [pickPool, pickId])

  function pickRandom() {
    if (pickPool.length === 0) return
    const currentIndex = pickPool.findIndex((m) => m.id === picked?.id)
    let nextIndex = Math.floor(Math.random() * pickPool.length)
    if (pickPool.length > 1 && nextIndex === currentIndex) {
      nextIndex = (nextIndex + 1) % pickPool.length
    }
    setPickId(pickPool[nextIndex].id)
  }

  function openManga(manga) {
    setSelectedMangaId(manga.id)
  }

  function handleRate(mangaId, rating) {
    const next = { ...ratings }
    if (rating == null) {
      delete next[mangaId]
    } else {
      next[mangaId] = rating
    }
    const saved = saveRatings(next)
    setRatings(next)
    return saved
  }

  const selectedManga = useMemo(
    () => mangas.find((manga) => String(manga.id) === String(selectedMangaId)) ?? null,
    [mangas, selectedMangaId],
  )

  if (loading) {
    return (
      <div className="app">
        <Header totalCount={0} totalUnread={0} view={view} setView={setView} />
        <p className="state-message">Loading your library…</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="app">
        <Header totalCount={0} totalUnread={0} view={view} setView={setView} />
        <p className="state-message state-message--error">
          Could not reach Suwayomi: {error}
        </p>
      </div>
    )
  }

  return (
    <div className="app">
      <Header
        totalCount={totalCount}
        totalUnread={totalUnread}
        query={query}
        setQuery={setQuery}
        view={view}
        setView={setView}
      />

      {view === 'analytics' ? (
        <AnalyticsView
          mangas={mangas}
          ratings={ratings}
          onRatingsImported={setRatings}
        />
      ) : (
        <>
          <ShelfRow mangas={shelfMangas} ratings={ratings} onOpen={openManga} />

          <section className="binge">
            <div className="binge__controls">
              <div>
                <h2 className="section-title">Binge Picker</h2>
                <p className="section-sub">Let the shelf decide what you read next.</p>
              </div>
              <div className="binge__actions">
                <div className="segmented" role="group" aria-label="Unread mode">
                  <button
                    type="button"
                    className={quickOnly ? 'segmented__btn' : 'segmented__btn segmented__btn--active'}
                    onClick={() => setQuickOnly(false)}
                    aria-pressed={!quickOnly}
                  >
                    Any Unread
                  </button>
                  <button
                    type="button"
                    className={quickOnly ? 'segmented__btn segmented__btn--active' : 'segmented__btn'}
                    onClick={() => setQuickOnly(true)}
                    aria-pressed={quickOnly}
                  >
                    Quick (&lt; {QUICK_UNREAD_LIMIT} unread)
                  </button>
                </div>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={pickRandom}
                  disabled={pickPool.length === 0}
                >
                  Pick for me
                </button>
                {pickPool.length === 0 && (
                  <p className="binge__empty">Nothing qualifies</p>
                )}
              </div>
            </div>

            {picked && (
              <div className="pick-card">
                <button
                  type="button"
                  className="pick-card__cover"
                  aria-label={`Open details for ${picked.title}`}
                  onClick={() => openManga(picked)}
                >
                  <Cover key={`${picked.id}:${picked.thumbnailUrl}`} manga={picked} />
                </button>
                <div className="pick-card__info">
                  <h3>
                    <button
                      type="button"
                      className="pick-card__title-btn"
                      title={picked.title}
                      onClick={() => openManga(picked)}
                    >
                      {picked.title}
                    </button>
                  </h3>
                  <p className="pick-card__meta">
                    {[
                      picked.author || picked.artist || 'Unknown author',
                      `${formatCount(normalizeUnread(picked.unreadCount))} unread`,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                  <button
                    type="button"
                    className="btn-link"
                    onClick={() => readInSuwayomi(picked)}
                  >
                    Read in Suwayomi ↗
                  </button>
                </div>
              </div>
            )}
          </section>

          <section className="library">
            <div className="library__bar">
              <h2 className="section-title">Library</h2>
              <div className="pills" role="group" aria-label="Filter by category">
                <button
                  type="button"
                  className={category === 'All' ? 'pill pill--active' : 'pill'}
                  onClick={() => setCategory('All')}
                  aria-pressed={category === 'All'}
                >
                  All
                  <span className="pill__count">{formatCount(mangas.length)}</span>
                </button>
                {categories.map((name) => (
                  <button
                    key={name}
                    type="button"
                    className={category === name ? 'pill pill--active' : 'pill'}
                    onClick={() => setCategory(name)}
                    aria-pressed={category === name}
                  >
                    {categoryLabel(name)}
                    <span className="pill__count">
                      {formatCount(categoryCounts.get(name) ?? 0)}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {visibleMangas.length === 0 ? (
              <div className="empty-panel" role="status">
                <p className="empty-panel__title">No series match</p>
                <p className="empty-panel__detail">
                  {query.trim() && category !== 'All'
                    ? `No results for “${query.trim()}” in ${categoryLabel(category)}.`
                    : query.trim()
                      ? `No results for “${query.trim()}”.`
                      : category !== 'All'
                        ? `No results in ${categoryLabel(category)}.`
                        : 'No series match your current filters.'}
                </p>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    setQuery('')
                    setCategory('All')
                  }}
                >
                  Clear filters
                </button>
              </div>
            ) : (
              <div className="grid">
                {visibleMangas.map((manga) => (
                  <BookCard
                    key={manga.id}
                    manga={manga}
                    rating={ratings[manga.id]}
                    onOpen={openManga}
                  />
                ))}
              </div>
            )}
          </section>
        </>
      )}

      {selectedManga && (
        <MangaModal
          manga={selectedManga}
          mangas={mangas}
          rating={ratings[selectedManga.id] ?? null}
          ratings={ratings}
          onRate={handleRate}
          onSelect={setSelectedMangaId}
          onClose={() => setSelectedMangaId(null)}
        />
      )}
    </div>
  )
}

function Header({ totalCount, totalUnread, query, setQuery, view, setView }) {
  return (
    <header className="header">
      <div className="header__title">
        <h1>Manga Shelf</h1>
        <p className="header__stats">
          {formatCount(totalCount)} series · {formatCount(totalUnread)} unread chapters
        </p>
      </div>
      <div className="view-switch" role="group" aria-label="Library view">
        <button
          type="button"
          className={
            view === 'shelf' ? 'view-switch__tab view-switch__tab--active' : 'view-switch__tab'
          }
          aria-pressed={view === 'shelf'}
          onClick={() => setView('shelf')}
        >
          Shelf
        </button>
        <button
          type="button"
          className={
            view === 'analytics'
              ? 'view-switch__tab view-switch__tab--active'
              : 'view-switch__tab'
          }
          aria-pressed={view === 'analytics'}
          onClick={() => setView('analytics')}
        >
          Analytics
        </button>
      </div>
      <div className="header__actions">
        {setQuery && view === 'shelf' && (
          <input
            type="search"
            className="header__search"
            placeholder="Search title or author…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search library"
          />
        )}
      </div>
    </header>
  )
}

export default App
