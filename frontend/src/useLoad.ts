import { useEffect, useState } from 'react'

type LoadState<T> =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; data: T }

export function messageOf(error: unknown) {
  return error instanceof Error ? error.message : 'Не удалось выполнить запрос'
}

export function useLoad<T>(load: (signal: AbortSignal) => Promise<T>) {
  const [revision, setRevision] = useState(0)
  const [result, setResult] = useState<{
    load: typeof load
    revision: number
    state: LoadState<T>
  }>()

  useEffect(() => {
    const controller = new AbortController()
    load(controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setResult({ load, revision, state: { kind: 'ready', data } })
      },
      (error: unknown) => {
        if (!controller.signal.aborted) {
          setResult({ load, revision, state: { kind: 'error', message: messageOf(error) } })
        }
      },
    )
    return () => controller.abort()
  }, [load, revision])

  const state: LoadState<T> =
    result?.load === load && result.revision === revision ? result.state : { kind: 'loading' }
  return { state, reload: () => setRevision((value) => value + 1) }
}
