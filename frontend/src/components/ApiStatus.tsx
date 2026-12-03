import { useEffect, useState } from 'react'
import { fetchHealth } from '../api/client'

type ApiState =
  | { kind: 'pending' }
  | { kind: 'ok'; status: string }
  | { kind: 'error'; message: string }

export function ApiStatus() {
  const [state, setState] = useState<ApiState>({ kind: 'pending' })

  useEffect(() => {
    const controller = new AbortController()

    fetchHealth(controller.signal)
      .then((data) => setState({ kind: 'ok', status: data.status }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) {
          return
        }
        const message = error instanceof Error ? error.message : 'неизвестная ошибка'
        setState({ kind: 'error', message })
      })

    return () => controller.abort()
  }, [])

  return (
    <p className={`status status--${state.kind}`} role="status" aria-live="polite">
      {state.kind === 'pending' && 'Проверяем API…'}
      {state.kind === 'ok' && `API доступен: ${state.status}`}
      {state.kind === 'error' && `API недоступен: ${state.message}`}
    </p>
  )
}
