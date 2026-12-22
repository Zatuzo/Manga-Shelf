const ANILIST_ENDPOINT = 'https://graphql.anilist.co'
const CACHE_KEY = 'manga-shelf:anilist-recs'
const CACHE_TTL_MS = 24 * 60 * 60 * 1000

const QUERY = `
  query ($search: String) {
    Media(search: $search, type: MANGA) {
      id
      siteUrl
      averageScore
      recommendations(sort: RATING_DESC, perPage: 8) {
        nodes {
          rating
          mediaRecommendation {
            id
            title {
              english
              romaji
            }
            coverImage {
              large
            }
            averageScore
            siteUrl
          }
        }
      }
    }
  }
`

function normalizeTitle(title) {
  return typeof title === 'string' ? title.trim().toLowerCase().replace(/\s+/g, ' ') : ''
}

function readCache() {
  if (typeof window === 'undefined') return {}
  try {
    const raw = window.localStorage.getItem(CACHE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
    return parsed
  } catch {
    return {}
  }
}

function writeCache(cache) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(cache))
  } catch {
    // Ignore storage quota/privacy errors; recommendations still render for this session.
  }
}

function normalizeRecommendation(node) {
  const media = node?.mediaRecommendation
  if (!media || typeof media !== 'object') return null

  const titles = [media.title?.english, media.title?.romaji]
    .filter((value) => typeof value === 'string' && value.trim())
    .map((value) => value.trim())
  const title = titles[0] ?? 'Untitled'
  const altTitle = titles[1] ?? ''
  const source =
    typeof media.siteUrl === 'string' && media.siteUrl
      ? media.siteUrl
      : media.id
        ? `https://anilist.co/manga/${media.id}`
        : `https://anilist.co/search/manga?search=${encodeURIComponent(title)}`

  return {
    id: media.id,
    title,
    altTitle,
    coverUrl: typeof media.coverImage?.large === 'string' ? media.coverImage.large : '',
    averageScore: typeof media.averageScore === 'number' ? media.averageScore : null,
    siteUrl: source,
  }
}

export async function fetchAniListRecommendations(title) {
  const key = normalizeTitle(title)
  if (!key) return []

  const cache = readCache()
  const cached = cache[key]
  if (
    cached &&
    typeof cached.cachedAt === 'number' &&
    Date.now() - cached.cachedAt < CACHE_TTL_MS &&
    Array.isArray(cached.items)
  ) {
    return cached.items
  }

  let payload
  try {
    const response = await fetch(ANILIST_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ query: QUERY, variables: { search: title.trim() } }),
    })
    if (!response.ok) return null
    payload = await response.json()
  } catch {
    return null
  }

  let media = payload?.data?.Media
  if (media === null) {
    // AniList returns no Media for an unmatched title; remember the miss.
    media = { recommendations: { nodes: [] } }
  } else if (!media || typeof media !== 'object') {
    return null
  }

  const nodes = Array.isArray(media.recommendations?.nodes)
    ? media.recommendations.nodes
    : []
  const seen = new Set()
  const items = []
  for (const node of nodes) {
    const item = normalizeRecommendation(node)
    if (!item) continue
    const idKey = String(item.id ?? item.title)
    if (seen.has(idKey)) continue
    seen.add(idKey)
    items.push(item)
    if (items.length >= 8) break
  }

  cache[key] = { cachedAt: Date.now(), items }
  writeCache(cache)
  return items
}
