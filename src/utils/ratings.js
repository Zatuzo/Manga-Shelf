const RATINGS_KEY = 'manga-shelf:ratings'

function isValidRating(value) {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 10
}

function normalizeTitle(title) {
  return typeof title === 'string' ? title.trim().toLowerCase() : ''
}

export function loadRatings() {
  if (typeof window === 'undefined') return {}
  try {
    const raw = window.localStorage.getItem(RATINGS_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
    const ratings = {}
    for (const [id, value] of Object.entries(parsed)) {
      if (isValidRating(value)) ratings[id] = value
    }
    return ratings
  } catch {
    return {}
  }
}

export function saveRatings(ratings) {
  if (typeof window === 'undefined') return false
  try {
    window.localStorage.setItem(RATINGS_KEY, JSON.stringify(ratings))
    return true
  } catch {
    // Ignore storage quota/privacy errors; ratings still work for this session.
    return false
  }
}

export function exportRatings(mangas = [], ratings = loadRatings()) {
  const rows = []
  const seen = new Set()
  for (const manga of Array.isArray(mangas) ? mangas : []) {
    const id = String(manga?.id ?? '')
    if (!id || seen.has(id)) continue
    const rating = ratings?.[manga.id] ?? ratings?.[id]
    if (!isValidRating(rating)) continue
    seen.add(id)
    rows.push({ id: manga.id, title: manga.title ?? '', rating })
  }

  if (
    typeof document === 'undefined' ||
    typeof URL === 'undefined' ||
    typeof URL.createObjectURL !== 'function'
  ) {
    return rows
  }

  const blob = new Blob([JSON.stringify(rows, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'manga-ratings.json'
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 0)
  return rows
}

export async function importRatings(file, mangas = []) {
  const current = loadRatings()
  let rows
  try {
    const text = typeof file === 'string' ? file : await file.text()
    rows = JSON.parse(text)
  } catch {
    return {
      imported: 0,
      skipped: 0,
      ratings: current,
      error: 'Could not read ratings file.',
    }
  }

  if (!Array.isArray(rows)) {
    return {
      imported: 0,
      skipped: 0,
      ratings: current,
      error: 'Ratings file must contain a JSON array.',
    }
  }

  const library = Array.isArray(mangas) ? mangas : []
  const byId = new Map()
  const byTitle = new Map()
  for (const manga of library) {
    byId.set(String(manga.id), manga)
    const titleKey = normalizeTitle(manga.title)
    if (!titleKey) continue
    const matches = byTitle.get(titleKey) ?? []
    matches.push(manga)
    byTitle.set(titleKey, matches)
  }

  const next = { ...current }
  let imported = 0
  let skipped = 0

  for (const row of rows) {
    if (!row || typeof row !== 'object' || Array.isArray(row)) {
      skipped += 1
      continue
    }
    if (!isValidRating(row.rating)) {
      skipped += 1
      continue
    }

    const rowId = row.id != null ? String(row.id) : ''
    const rowTitle = normalizeTitle(row.title)
    let match = null

    if (rowId && rowTitle) {
      const candidate = byId.get(rowId)
      if (candidate && normalizeTitle(candidate.title) === rowTitle) {
        match = candidate
      }
    }

    if (!match && rowTitle) {
      const titleMatches = byTitle.get(rowTitle) ?? []
      if (titleMatches.length === 1) match = titleMatches[0]
    }

    if (!match) {
      skipped += 1
      continue
    }

    next[match.id] = row.rating
    imported += 1
  }

  saveRatings(next)
  return { imported, skipped, ratings: next }
}
