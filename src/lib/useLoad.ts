import { useEffect, useState } from 'react'

export type Loaded<T> = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; data: T }

/** Runs `load` whenever `key` changes; reports loading until the result for the current key arrives. */
export function useLoad<T>(key: string, load: () => Promise<T>): Loaded<T> {
  const [res, setRes] = useState<{ key: string; data?: T; error?: string } | null>(null)

  useEffect(() => {
    let cancelled = false
    load().then(
      (data) => !cancelled && setRes({ key, data }),
      (err: { message?: string }) => !cancelled && setRes({ key, error: err.message ?? String(err) }),
    )
    return () => {
      cancelled = true
    }
    // `load` is re-created every render; `key` is what identifies the request.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  if (!res || res.key !== key) return { status: 'loading' }
  if (res.error !== undefined) return { status: 'error', message: res.error }
  return { status: 'ready', data: res.data as T }
}
