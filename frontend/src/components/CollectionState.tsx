import type { Page } from '../api/client'

export function LoadError({ message, retry }: { message: string; retry: () => void }) {
  return <div role="alert"><p>{message}</p><button onClick={retry}>Повторить</button></div>
}

export function Pagination<T>({ page, go }: { page: Page<T>; go: (offset: number) => void }) {
  const { offset, limit, total, items } = page
  return (
    <div className="toolbar">
      <span>Показано {items.length ? `${offset + 1}–${offset + items.length}` : '0'} из {total}</span>
      <button disabled={offset === 0} onClick={() => go(Math.max(0, offset - limit))}>Назад</button>
      <button disabled={offset + limit >= total} onClick={() => go(offset + limit)}>Вперёд</button>
    </div>
  )
}
