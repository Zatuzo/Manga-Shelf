import { useRef, useState } from 'react'
import { SUWAYOMI_BASE_URL } from '../api/suwayomi.js'
import { computeLibraryStats } from '../utils/stats.js'
import { exportRatings, importRatings } from '../utils/ratings.js'

function formatNumber(value) {
  return (Number(value) || 0).toLocaleString('en-US')
}

function categoryLabel(name) {
  return name.toUpperCase() === 'DEFAULT' ? 'Active' : name
}

export default function AnalyticsView({ mangas, ratings = {}, onRatingsImported }) {
  const stats = computeLibraryStats(mangas)
  const maxGenreCount = Math.max(1, ...stats.topGenres.map(({ count }) => count))
  const completedDenominator = stats.completion.completed + stats.completion.active
  const fileInputRef = useRef(null)
  const [importStatus, setImportStatus] = useState('')

  async function handleImportFile(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    const result = await importRatings(file, mangas)
    if (result.error) {
      setImportStatus(result.error)
      return
    }
    setImportStatus(`${result.imported} imported, ${result.skipped} skipped`)
    onRatingsImported?.(result.ratings)
  }

  return (
    <main className="analytics">
      <section className="analytics__kpis" aria-label="Library summary">
        <Kpi label="Total Series" value={formatNumber(stats.totalSeries)} />
        <Kpi label="Unread Chapters" value={formatNumber(stats.totalUnreadChapters)} />
        <Kpi
          label="Series Completed"
          value={`${stats.completion.percent.toFixed(1)}%`}
          subtext={`${formatNumber(stats.completion.completed)} of ${formatNumber(completedDenominator)} · excl. dropped`}
        />
        <Kpi label="Active w/ Unread" value={formatNumber(stats.activeWithUnread)} />
      </section>

      <div className="analytics__grid">
        <section className="analytics-card">
          <h2 className="section-title">Category Breakdown</h2>
          {stats.categoryCounts.length === 0 ? (
            <p className="analytics__empty">No category data yet.</p>
          ) : (
            <div className="category-bars">
              {stats.categoryCounts.map(({ name, count }) => (
                <div className="category-bars__row" key={name}>
                  <div className="category-bars__labels">
                    <span>{categoryLabel(name)}</span>
                    <span>{formatNumber(count)}</span>
                  </div>
                  <div className="analytics-bar" aria-hidden="true">
                    <span
                      className="analytics-bar__fill"
                      style={{
                        width: `${stats.totalSeries === 0 ? 0 : (count / stats.totalSeries) * 100}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="analytics-card">
          <h2 className="section-title">Top Genres</h2>
          {stats.topGenres.length === 0 ? (
            <p className="analytics__empty">No genre data yet.</p>
          ) : (
            <div className="genre-bars">
              {stats.topGenres.map(({ genre, count }) => (
                <div className="genre-bars__row" key={genre}>
                  <span className="genre-bars__name" title={genre}>{genre}</span>
                  <div className="analytics-bar" aria-hidden="true">
                    <span
                      className="analytics-bar__fill analytics-bar__fill--genre"
                      style={{ width: `${(count / maxGenreCount) * 100}%` }}
                    />
                  </div>
                  <span className="genre-bars__count">{formatNumber(count)}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <section className="analytics-card analytics-card--backlogs">
        <div className="analytics-card__heading">
          <div>
            <h2 className="section-title">Biggest Unread Backlogs</h2>
            <p className="section-sub">Series with the most chapters waiting.</p>
          </div>
        </div>
        {stats.biggestBacklogs.length === 0 ? (
          <p className="analytics__empty">Nothing unread in your library.</p>
        ) : (
          <ol className="backlog-list">
            {stats.biggestBacklogs.map((manga) => (
              <li className="backlog-list__item" key={manga.id}>
                <span className="backlog-list__count">
                  {formatNumber(Number(manga.unreadCount) || 0)}
                </span>
                <span className="backlog-list__title" title={manga.title}>
                  {manga.title}
                </span>
                <a
                  className="backlog-list__link"
                  href={`${SUWAYOMI_BASE_URL}/manga/${manga.id}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Read in Suwayomi ↗
                </a>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section className="analytics-card ratings-transfer">
        <div>
          <h2 className="section-title">Ratings Backup</h2>
          <p className="section-sub">Export your ratings or import a saved JSON file.</p>
        </div>
        <div className="ratings-transfer__actions">
          <button
            type="button"
            className="btn-secondary"
            title="Download ratings as manga-ratings.json"
            onClick={() => exportRatings(mangas, ratings)}
          >
            Export
          </button>
          <button
            type="button"
            className="btn-secondary"
            title="Import ratings from a JSON file"
            onClick={() => fileInputRef.current?.click()}
          >
            Import
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="visually-hidden"
            aria-label="Ratings JSON file"
            onChange={handleImportFile}
          />
        </div>
        {importStatus && (
          <p className="ratings-transfer__status" role="status">
            {importStatus}
          </p>
        )}
      </section>
    </main>
  )
}

function Kpi({ label, value, subtext }) {
  return (
    <article className="analytics-kpi">
      <p className="analytics-kpi__label">{label}</p>
      <p className="analytics-kpi__value">{value}</p>
      {subtext && <p className="analytics-kpi__hint">{subtext}</p>}
    </article>
  )
}
