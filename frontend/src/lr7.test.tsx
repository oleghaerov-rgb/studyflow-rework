import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DeleteDialog } from './components/DeleteDialog'
import { TaskForm } from './components/TaskForm'
import { Badge, Button, Card, Select, Spinner } from './components/ui/Controls'
import { CoursesPage } from './pages/CoursesPage'
import { TasksPage } from './pages/TasksPage'
import type { Course, Task } from './api/client'

const alpha: Course = { id: 1, name: 'Алгебра' }
const task: Task = {
  id: 7, title: 'Конспект', description: null, due_at: null, status: 'todo', course_id: 1,
  created_at: '2026-12-03T08:00:00Z', updated_at: '2026-12-03T08:00:00Z',
}
const page = <T,>(items: T[]) => ({ items, limit: 20, offset: 0, total: items.length })

beforeEach(() => {
  // jsdom не реализует открытие нативного диалога. Браузер проверяется отдельно.
  Object.defineProperties(HTMLDialogElement.prototype, {
    showModal: { configurable: true, value(this: HTMLDialogElement) { this.open = true } },
    close: { configurable: true, value(this: HTMLDialogElement) { this.open = false } },
  })
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('Компоненты', () => {
  it('Button сохраняет нативный тип и блокирует повторную отправку', async () => {
    const submit = vi.fn((event) => event.preventDefault())
    render(<form onSubmit={submit}>
      <Button size="sm">Отмена</Button>
      <Button type="submit" loading loadingLabel="Сохраняем…">Сохранить</Button>
    </form>)
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Отмена' }))
    const saving = screen.getByRole<HTMLButtonElement>('button', { name: 'Сохраняем…' })
    expect(saving.disabled).toBe(true)
    expect(saving.getAttribute('aria-busy')).toBe('true')
    await user.click(saving)
    expect(submit).not.toHaveBeenCalled()
  })

  it('Select связывает ошибку и подсказку и передаёт выбранное значение', async () => {
    const change = vi.fn()
    render(<Select id="status" label="Статус" value="" error="Выберите статус" hint="Один статус"
      onValueChange={change} options={[{ value: '', label: 'Все' }, { value: 'done', label: 'Готово' }]} />)
    const select = screen.getByRole('combobox', { name: 'Статус' })
    expect(select.getAttribute('aria-invalid')).toBe('true')
    expect(select.getAttribute('aria-describedby')).toBe('status-hint status-error')
    await userEvent.setup().selectOptions(select, 'done')
    expect(change).toHaveBeenCalledWith('done')
  })

  it('Card, Badge и Spinner дают заголовок, читаемый статус и текст загрузки', () => {
    render(<Card title="Задачи" headingLevel={2}>
      <Badge status="in_progress" />
      <Spinner label="Загружаем задачи…" />
      <Spinner decorative />
    </Card>)
    expect(screen.getByRole('heading', { name: 'Задачи', level: 2 })).toBeTruthy()
    expect(screen.getByText('В работе')).toBeTruthy()
    expect(screen.getByRole('status').textContent).toBe('Загружаем задачи…')
  })
})

describe('Экраны', () => {
  it('форма задачи фокусирует первое неверное поле и связывает ошибки с полями', async () => {
    const fetch = vi.fn()
    vi.stubGlobal('fetch', fetch)
    const user = userEvent.setup()
    render(<TaskForm task={null} courses={[alpha]} close={() => {}} saved={() => {}} />)
    await user.click(screen.getByRole('button', { name: 'Сохранить' }))
    const title = screen.getByRole('textbox', { name: 'Название *' })
    const course = screen.getByRole('combobox', { name: 'Дисциплина *' })
    expect(document.activeElement).toBe(title)
    for (const [field, message] of [[title, 'Введите название задачи'], [course, 'Выберите дисциплину для задачи']] as const) {
      expect(field.getAttribute('aria-invalid')).toBe('true')
      expect(field.getAttribute('aria-describedby')?.split(' ')).toContain(screen.getByText(message).id)
    }
    expect(fetch).not.toHaveBeenCalled()
  })

  it('форма дисциплины показывает локальную ошибку и сохраняет ввод при 409', async () => {
    const fetch = vi.fn(async (_url: string, init?: RequestInit) => init?.method === 'POST'
      ? Response.json({ detail: 'Название уже используется', code: 'conflict' }, { status: 409 })
      : Response.json(page([alpha])))
    vi.stubGlobal('fetch', fetch)
    const user = userEvent.setup()
    render(<CoursesPage />)
    await screen.findByText('Алгебра')
    await user.click(screen.getByRole('button', { name: 'Создать дисциплину' }))
    await user.click(screen.getByRole('button', { name: 'Сохранить' }))
    const name = screen.getByRole<HTMLInputElement>('textbox', { name: 'Название *' })
    expect(document.activeElement).toBe(name)
    expect(screen.getByText('Введите название дисциплины').id).toBe(`${name.id}-error`)
    await user.type(name, 'Алгебра')
    await user.click(screen.getByRole('button', { name: 'Сохранить' }))
    expect((await screen.findByRole('alert')).textContent).toBe('Название уже используется')
    expect(name.value).toBe('Алгебра')
  })

  it('список задач повторяет сбой загрузки, применяет оба фильтра и сбрасывает их', async () => {
    let failed = false
    const fetch = vi.fn(async (url: string) => {
      if (url.startsWith('/api/courses')) return Response.json(page([alpha]))
      if (!failed) {
        failed = true
        return Response.json({ detail: 'Сбой загрузки', code: 'internal_error' }, { status: 500 })
      }
      return Response.json(page(url.includes('status=done') ? [] : [task]))
    })
    vi.stubGlobal('fetch', fetch)
    const user = userEvent.setup()
    render(<TasksPage openCourses={() => {}} />)
    expect((await screen.findByRole('alert')).textContent).toBe('Сбой загрузки')
    await user.click(screen.getByRole('button', { name: 'Повторить' }))
    await screen.findByText('Конспект')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Дисциплина' }), '1')
    await screen.findByText('Конспект')
    await user.selectOptions(screen.getAllByRole('combobox', { name: 'Статус' })[0], 'done')
    await screen.findByRole('heading', { name: 'По выбранным фильтрам задач нет' })
    expect(fetch.mock.calls.some(([url]) => url.includes('status=done&course_id=1'))).toBe(true)
    await user.click(screen.getByRole('button', { name: 'Сбросить фильтры' }))
    await screen.findByText('Конспект')
    expect(screen.getByRole<HTMLSelectElement>('combobox', { name: 'Дисциплина' }).value).toBe('')
  })

  it('удаление задачи переводит фокус на заголовок, когда кнопка исчезает', async () => {
    let deleted = false
    const fetch = vi.fn(async (url: string, init?: RequestInit) => {
      if (url.startsWith('/api/courses')) return Response.json(page([alpha]))
      if (init?.method === 'DELETE') {
        deleted = true
        return new Response(null, { status: 204 })
      }
      return Response.json(page(deleted ? [] : [task]))
    })
    vi.stubGlobal('fetch', fetch)
    const user = userEvent.setup()
    render(<TasksPage openCourses={() => {}} />)
    const trigger = await screen.findByRole('button', { name: 'Удалить' })
    trigger.focus()
    await user.keyboard('{Enter}')
    const dialog = screen.getByRole('dialog', { name: 'Удалить задачу?' })
    expect(document.activeElement).toBe(within(dialog).getByRole('button', { name: 'Отмена' }))
    await user.click(within(dialog).getByRole('button', { name: 'Удалить' }))
    await screen.findByRole('heading', { name: 'Пока нет задач' })
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Задачи' })))
    expect(fetch).toHaveBeenCalledWith('/api/tasks/7', expect.objectContaining({ method: 'DELETE' }))
  })

  it.each(['escape', 'backdrop'] as const)('отмена через %s возвращает фокус и не подтверждает', async (method) => {
    const confirm = vi.fn()
    const user = userEvent.setup()
    function show(open: boolean) {
      return <>
        <Button onClick={() => view.rerender(show(true))}>Открыть удаление</Button>
        <DeleteDialog title="Удалить задачу?" name={open ? 'Конспект' : null}
          cancel={() => view.rerender(show(false))} confirm={confirm} />
      </>
    }
    const view = render(show(false))
    const trigger = screen.getByRole('button', { name: 'Открыть удаление' })
    trigger.focus()
    await user.keyboard('{Enter}')
    const dialog = screen.getByRole('dialog')
    expect(document.activeElement).toBe(within(dialog).getByRole('button', { name: 'Отмена' }))
    if (method === 'escape') {
      fireEvent(dialog, new Event('cancel', { cancelable: true }))
    } else {
      fireEvent.pointerDown(dialog)
      fireEvent.click(dialog)
    }
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(trigger)
    expect(confirm).not.toHaveBeenCalled()
  })
})
