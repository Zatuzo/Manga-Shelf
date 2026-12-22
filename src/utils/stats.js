function categoryNames(manga) {
  return manga.categories?.nodes?.map((category) => category.name).filter(Boolean) ?? []
}

const FORMAT_TAGS = new Set([
  'manga',
  'manhwa',
  'manhua',
  'webtoon',
  'long strip',
  'full color',
])

export function genresOf(manga) {
  const genres = Array.isArray(manga.genre)
    ? manga.genre
    : typeof manga.genre === 'string'
      ? manga.genre.split(',')
      : []

  return genres
    .map((genre) => (typeof genre === 'string' ? genre.trim() : ''))
    .filter((genre) => genre && !FORMAT_TAGS.has(genre.toLowerCase()))
}

export function normalizeUnread(value) {
  const unreadCount = Number(value)
  return Number.isFinite(unreadCount) ? Math.max(0, Math.trunc(unreadCount)) : 0
}

export function computeLibraryStats(mangas) {
  const series = Array.isArray(mangas) ? mangas : []
  const categories = new Map()
  const genres = new Map()
  let totalUnreadChapters = 0
  let completed = 0
  let active = 0
  let dropped = 0
  let activeWithUnread = 0

  for (const manga of series) {
    const names = categoryNames(manga)
    const assignedCategories = names.length > 0 ? names : ['DEFAULT']
    const normalizedCategories = new Set(assignedCategories.map((name) => name.toUpperCase()))
    const unreadCount = normalizeUnread(manga.unreadCount)

    totalUnreadChapters += unreadCount

    for (const name of new Set(assignedCategories)) {
      categories.set(name, (categories.get(name) ?? 0) + 1)
    }

    for (const genre of new Set(genresOf(manga))) {
      genres.set(genre, (genres.get(genre) ?? 0) + 1)
    }

    if (normalizedCategories.has('DROPPED')) {
      dropped += 1
    } else if (normalizedCategories.has('COMPLETED')) {
      completed += 1
    } else {
      active += 1
      if (unreadCount > 0) activeWithUnread += 1
    }
  }

  return {
    totalSeries: series.length,
    totalUnreadChapters,
    categoryCounts: [...categories]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
    completion: {
      completed,
      active,
      dropped,
      percent: completed + active === 0 ? 0 : (completed / (completed + active)) * 100,
    },
    activeWithUnread,
    topGenres: [...genres]
      .map(([genre, count]) => ({ genre, count }))
      .sort((a, b) => b.count - a.count || a.genre.localeCompare(b.genre))
      .slice(0, 10),
    biggestBacklogs: [...series]
      .filter((manga) => normalizeUnread(manga.unreadCount) > 0)
      .sort(
        (a, b) =>
          normalizeUnread(b.unreadCount) - normalizeUnread(a.unreadCount) ||
          (a.title ?? '').localeCompare(b.title ?? ''),
      )
      .slice(0, 8),
  }
}
