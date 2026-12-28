import { useCallback, useEffect, useState } from 'react'

const PAGE = 50

// Lista paginada com busca no servidor (debounce de 250ms)
export function usePagedSearch<T>(fetchPage: (query: string, from: number, to: number) => Promise<{ data: T[]; error: string | null }>) {
  const [query, setQuery] = useState('')
  const [rows, setRows] = useState<T[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [hasMore, setHasMore] = useState(false)

  const load = useCallback(
    async (q: string, from: number) => {
      setLoading(true)
      const res = await fetchPage(q.trim(), from, from + PAGE - 1)
      setError(res.error)
      setRows((prev) => (from === 0 ? res.data : [...prev, ...res.data]))
      setHasMore(res.data.length === PAGE)
      setLoading(false)
    },
    [fetchPage],
  )

  useEffect(() => {
    const t = setTimeout(() => void load(query, 0), 250)
    return () => clearTimeout(t)
  }, [query, load])

  return {
    query,
    setQuery,
    rows,
    loading,
    error,
    hasMore,
    loadMore: () => void load(query, rows.length),
    reload: () => void load(query, 0),
  }
}

export function likePattern(q: string) {
  return `%${q.replace(/[%_,()]/g, ' ')}%`
}
