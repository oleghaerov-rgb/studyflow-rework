import { useCallback, useId, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { deleteCourse, listCourses, saveCourse } from '../api/client'
import type { Course } from '../api/client'
import { LoadError, Pagination } from '../components/CollectionState'
import { DeleteDialog } from '../components/DeleteDialog'
import { Button, Card, Input, Spinner } from '../components/ui/Controls'
import { messageOf, useLoad } from '../useLoad'

export function CoursesPage() {
  const [offset, setOffset] = useState(0)
  const [editor, setEditor] = useState<{ id?: number; name: string }>()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [deletion, setDeletion] = useState<{ course: Course; trigger: HTMLButtonElement }>()
  const heading = useRef<HTMLHeadingElement>(null)
  const nameId = useId()
  const load = useCallback((signal: AbortSignal) => listCourses(offset, signal), [offset])
  const { state, reload } = useLoad(load)
  const length = Array.from(editor?.name.trim() ?? '').length
  const nameError = length > 120 ? 'Название должно содержать не более 120 символов'
    : submitted && length === 0 ? 'Введите название дисциплины' : undefined

  async function mutate(action: () => Promise<unknown>, nextOffset: number) {
    setPending(true)
    setError('')
    try {
      await action()
      setEditor(undefined)
      setOffset(nextOffset)
      reload()
      return true
    } catch (failure) {
      setError(messageOf(failure))
      return false
    } finally {
      setPending(false)
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editor || pending) return
    setSubmitted(true)
    if (length < 1 || length > 120) {
      document.getElementById(nameId)?.focus()
      return
    }
    void mutate(() => saveCourse(editor.name.trim(), editor.id), offset)
  }

  function open(course?: Course) {
    setError('')
    setSubmitted(false)
    setEditor(course ?? { name: '' })
  }

  async function confirmDelete() {
    if (!deletion || state.kind !== 'ready') return
    const { course, trigger } = deletion
    const { items, limit } = state.data
    const nextOffset = items.length === 1 ? Math.max(0, offset - limit) : offset
    setDeletion(undefined)
    const removed = await mutate(() => deleteCourse(course.id), nextOffset)
    requestAnimationFrame(() => (removed ? heading.current : trigger)?.focus())
  }

  return (
    <section>
      <div className="toolbar">
        <h2 ref={heading} tabIndex={-1}>Дисциплины</h2>
        <Button variant="primary" onClick={() => open()} disabled={state.kind !== 'ready' || pending || Boolean(editor)}>
          Создать дисциплину
        </Button>
      </div>
      {state.kind === 'loading' && <Spinner label="Загружаем дисциплины…" />}
      {state.kind === 'error' && <LoadError message={state.message} retry={reload} />}
      {editor && (
        <form className="editor" onSubmit={submit} noValidate aria-busy={pending}>
          <h3>{editor.id === undefined ? 'Новая дисциплина' : 'Переименование дисциплины'}</h3>
          {error && <p role="alert">{error}</p>}
          <fieldset disabled={pending}>
            <Input id={nameId} label="Название *" required value={editor.name} hint={`${length} / 120`}
              onValueChange={(name) => setEditor({ ...editor, name })} error={nameError} />
            <div className="toolbar">
              <Button type="submit" variant="primary" loading={pending} loadingLabel="Сохраняем…">Сохранить</Button>
              <Button onClick={() => { setEditor(undefined); setError('') }}>Отмена</Button>
            </div>
          </fieldset>
        </form>
      )}
      {pending && <Spinner label="Сохраняем изменения…" size="sm" />}
      {error && !editor && <p role="alert">{error}</p>}
      {state.kind === 'ready' && (
        <fieldset disabled={pending || Boolean(editor)}>
          {state.data.items.length === 0 && <Card title="Пока нет дисциплин"
            actions={<Button variant="primary" onClick={() => open()}>Создать первую дисциплину</Button>}>
            <p>Дисциплина нужна, чтобы добавить первую задачу.</p>
          </Card>}
          <ul className="records">
            {state.data.items.map((course) => (
              <li key={course.id} className="toolbar">
                <strong>{course.name}</strong>
                <Button size="sm" onClick={() => open(course)}>Переименовать</Button>
                <Button size="sm" onClick={(event) => {
                  event.currentTarget.focus()
                  setDeletion({ course, trigger: event.currentTarget })
                }}>Удалить</Button>
              </li>
            ))}
          </ul>
          <Pagination page={state.data} go={setOffset} />
        </fieldset>
      )}
      <DeleteDialog title="Удалить дисциплину?" name={deletion?.course.name ?? null}
        cancel={() => setDeletion(undefined)} confirm={() => void confirmDelete()} />
    </section>
  )
}
