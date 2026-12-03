import type { Page } from '../api/client'
import { Button, Card } from './ui/Controls'

export function LoadError({ message, retry }: { message: string; retry: () => void }) {
  return <Card><p role="alert">{message}</p><Button onClick={retry}>Повторить</Button></Card>
}

export function Pagination<T>({ page, go }: { page: Page<T>; go: (offset: number) => void }) {
  const { offset, limit, total, items } = page
  return (
    <div className="toolbar">
      <span>Показано {items.length ? `${offset + 1}–${offset + items.length}` : '0'} из {total}</span>
      <Button size="sm" disabled={offset === 0} onClick={() => go(Math.max(0, offset - limit))}>Назад</Button>
      <Button size="sm" disabled={offset + limit >= total} onClick={() => go(offset + limit)}>Вперёд</Button>
    </div>
  )
}
