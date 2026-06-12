// ── useApi hook ───────────────────────────────────────────────
// Generic hook for API calls with loading/error state
import { useState, useEffect, useCallback } from 'react'

export function useApi(apiFn, deps = [], immediate = true) {
  const [data,    setData]    = useState(null)
  const [loading, setLoading] = useState(immediate)
  const [error,   setError]   = useState(null)

  const execute = useCallback(async (...args) => {
    setLoading(true)
    setError(null)
    try {
      const res = await apiFn(...args)
      setData(res.data.data ?? res.data)
      return res.data
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Something went wrong'
      setError(msg)
      throw err
    } finally {
      setLoading(false)
    }
  }, deps)

  useEffect(() => {
    if (immediate) execute()
  }, [immediate])

  return { data, loading, error, execute, setData }
}

// Poll API on interval
export function usePollApi(apiFn, intervalMs = 10000, deps = []) {
  const { data, loading, error, execute, setData } = useApi(apiFn, deps, true)

  useEffect(() => {
    const timer = setInterval(execute, intervalMs)
    return () => clearInterval(timer)
  }, [execute, intervalMs])

  return { data, loading, error, execute, setData }
}
