import { useCallback, useState } from 'react'
import type { FormEvent } from 'react'
import { deleteCourse, listCourses, saveCourse } from '../api/client'
import type { Course } from '../api/client'
import { LoadError, Pagination } from '../components/CollectionState'
import { messageOf, useLoad } from '../useLoad'

export function CoursesPage() {
  const [offset, setOffset] = useState(0)
  const [editor, setEditor] = useState<{ id?: number; name: string }>()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const load = useCallback((signal: AbortSignal) => listCourses(offset, signal), [offset])
  const { state, reload } = useLoad(load)
  const length = Array.from(editor?.name.trim() ?? '').length

  async function mutate(action: () => Promise<unknown>, nextOffset: number) {
    setPending(true)
    setError('')
    try {
      await action()
      setEditor(undefined)
      setOffset(nextOffset)
      reload()
    } catch (failure) {
      setError(messageOf(failure))
    } finally {
      setPending(false)
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editor || pending || length < 1 || length > 120) return
    void mutate(() => saveCourse(editor.name.trim(), editor.id), offset)
  }

  function open(course?: Course) {
    setError('')
    setEditor(course ?? { name: '' })
  }

  return (
    <section>
      <div className="toolbar">
        <h2>Дисциплины</h2>
        <button onClick={() => open()} disabled={state.kind !== 'ready' || pending || Boolean(editor)}>
          Создать дисциплину
        </button>
      </div>
      {state.kind === 'loading' && <p role="status">Загружаем дисциплины…</p>}
      {state.kind === 'error' && <LoadError message={state.message} retry={reload} />}
      {editor && (
        <form className="editor" onSubmit={submit}>
          <h3>{editor.id === undefined ? 'Новая дисциплина' : 'Переименование дисциплины'}</h3>
          <fieldset disabled={pending}>
            <label>Название *<input required value={editor.name}
              onChange={(event) => setEditor({ ...editor, name: event.target.value })} />
              <small>{length} / 120{length > 120 ? ' — сократите название' : ''}</small>
            </label>
            <div className="toolbar">
              <button type="submit" disabled={length < 1 || length > 120}>Сохранить</button>
              <button type="button" onClick={() => { setEditor(undefined); setError('') }}>Отмена</button>
            </div>
          </fieldset>
        </form>
      )}
      {pending && <p role="status">Сохраняем изменения…</p>}
      {error && <p role="alert">{error}</p>}
      {state.kind === 'ready' && (
        <fieldset disabled={pending || Boolean(editor)}>
          {state.data.items.length === 0 && <p>Пока нет дисциплин.</p>}
          <ul className="records">
            {state.data.items.map((course) => (
              <li key={course.id} className="toolbar">
                <strong>{course.name}</strong>
                <button onClick={() => open(course)}>Переименовать</button>
                <button onClick={() => {
                  if (!window.confirm(`Удалить дисциплину «${course.name}»?`)) return
                  const nextOffset = state.data.items.length === 1
                    ? Math.max(0, offset - state.data.limit) : offset
                  void mutate(() => deleteCourse(course.id), nextOffset)
                }}>Удалить</button>
              </li>
            ))}
          </ul>
          <Pagination page={state.data} go={setOffset} />
        </fieldset>
      )}
    </section>
  )
}
