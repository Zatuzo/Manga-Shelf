import { useMemo, useState } from 'react'
import BookCard from './components/BookCard.jsx'
import Cover from './components/Cover.jsx'
import ShelfRow from './components/ShelfRow.jsx'
import { readInSuwayomi } from './api/suwayomi.js'
import { useSuwayomiLibrary } from './hooks/useSuwayomi.js'

const QUICK_UNREAD_LIMIT = 35
const SHELF_SIZE = 14

function categoryNames(manga) {
  return manga.categories?.nodes?.map((c) => c.name).filter(Boolean) ?? []
}

function App() {
  const { mangas, totalCount, loading, error } = useSuwayomiLibrary()
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All')
  const [quickOnly, setQuickOnly] = useState(false)


  const categories = useMemo(() => {
    const names = new Set()
    for (const manga of mangas) {
      for (const name of categoryNames(manga)) names.add(name)
    }
    return [...names].sort()
  }, [mangas])

  const totalUnread = useMemo(
    () => mangas.reduce((sum, m) => sum + (m.unreadCount ?? 0), 0),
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
        .filter((m) => m.unreadCount > 0)
        .sort((a, b) => b.unreadCount - a.unreadCount)
        .slice(0, SHELF_SIZE),
    [visibleMangas],
  )

  const pickPool = useMemo(
    () =>
      mangas.filter(
        (m) => m.unreadCount > 0 && (!quickOnly || m.unreadCount < QUICK_UNREAD_LIMIT),
      ),
    [mangas, quickOnly],
  )

  const [pickIndex, setPickIndex] = useState(() =>
    pickPool.length === 0 ? -1 : Math.floor(Math.random() * pickPool.length),
  )
  const picked =
    pickPool.length > 0 && pickIndex >= 0 ? pickPool[pickIndex % pickPool.length] : null

  function pickRandom() {
    if (pickPool.length === 0) return
    setPickIndex(Math.floor(Math.random() * pickPool.length))
  }

  if (loading) {
    return (
      <div className="app">
        <Header totalCount={0} totalUnread={0} />
        <p className="state-message">Loading your library…</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="app">
        <Header totalCount={0} totalUnread={0} />
        <p className="state-message state-message--error">
          Could not reach Suwayomi: {error}
        </p>
      </div>
    )
  }

  return (
    <div className="app">
      <Header totalCount={totalCount} totalUnread={totalUnread} query={query} setQuery={setQuery} />

      <ShelfRow mangas={shelfMangas} />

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
              >
                Any Unread
              </button>
              <button
                type="button"
                className={quickOnly ? 'segmented__btn segmented__btn--active' : 'segmented__btn'}
                onClick={() => setQuickOnly(true)}
              >
                Quick (&lt; {QUICK_UNREAD_LIMIT} unread)
              </button>
            </div>
            <button type="button" className="btn-primary" onClick={pickRandom}>
              Pick for me
            </button>
          </div>
        </div>

        {picked && (
          <div className="pick-card">
            <Cover key={`${picked.id}:${picked.thumbnailUrl}`} manga={picked} />
            <div className="pick-card__info">
              <h3>{picked.title}</h3>
              <p className="pick-card__meta">
                {[picked.author, `${picked.unreadCount} unread`].filter(Boolean).join(' · ')}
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
            >
              All
            </button>
            {categories.map((name) => (
              <button
                key={name}
                type="button"
                className={category === name ? 'pill pill--active' : 'pill'}
                onClick={() => setCategory(name)}
              >
                {name}
              </button>
            ))}
          </div>
        </div>

        {visibleMangas.length === 0 ? (
          <p className="state-message">No series match this filter.</p>
        ) : (
          <div className="grid">
            {visibleMangas.map((manga) => (
              <BookCard key={manga.id} manga={manga} />
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

function Header({ totalCount, totalUnread, query, setQuery }) {
  return (
    <header className="header">
      <div className="header__title">
        <h1>Manga Shelf</h1>
        <p className="header__stats">
          {totalCount} series · {totalUnread} unread chapters
        </p>
      </div>
      {setQuery && (
        <input
          type="search"
          className="header__search"
          placeholder="Search title or author…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search library"
        />
      )}
    </header>
  )
}

export default App
