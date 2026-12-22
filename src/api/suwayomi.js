export const SUWAYOMI_BASE_URL = 'http://127.0.0.1:4567'

const QUERY = `
  query Library {
    mangas(condition: { inLibrary: true }) {
      totalCount
      nodes {
        id
        title
        author
        artist
        description
        status
        genre
        unreadCount
        thumbnailUrl
        categories {
          nodes {
            name
          }
        }
      }
    }
  }
`

export function readInSuwayomi(manga) {
  window.open(`${SUWAYOMI_BASE_URL}/manga/${manga.id}`, '_blank', 'noopener,noreferrer')
}

export async function fetchLibrary() {
  const response = await fetch('/api/graphql', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: QUERY }),
  })

  if (!response.ok) {
    throw new Error(`Suwayomi request failed: HTTP ${response.status}`)
  }

  const payload = await response.json()

  if (payload.errors?.length) {
    throw new Error(`Suwayomi GraphQL error: ${payload.errors.map((e) => e.message).join('; ')}`)
  }

  const mangas = payload.data?.mangas?.nodes
  if (!Array.isArray(mangas)) {
    throw new Error('Suwayomi response missing mangas.nodes')
  }

  return {
    totalCount: payload.data.mangas.totalCount ?? mangas.length,
    mangas,
  }
}
