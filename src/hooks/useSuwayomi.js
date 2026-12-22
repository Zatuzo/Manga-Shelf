import { useEffect, useMemo, useState } from 'react'
import { fetchLibrary } from '../api/suwayomi.js'

const EMPTY = []

export function useSuwayomiLibrary() {
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false

    fetchLibrary()
      .then((res) => {
        if (!cancelled) setResult(res)
      })
      .catch((err) => {
        if (!cancelled) setError(err.message)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [])

  return useMemo(
    () => ({
      mangas: result?.mangas ?? EMPTY,
      totalCount: result?.totalCount ?? 0,
      loading,
      error,
    }),
    [result, loading, error],
  )
}
