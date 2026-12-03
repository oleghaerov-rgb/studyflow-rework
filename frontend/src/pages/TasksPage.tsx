import { useCallback, useId, useRef, useState } from 'react'
import { deleteTask, listAllCourses, listTasks, taskStatuses, updateTask } from '../api/client'
import type { Task, TaskStatus } from '../api/client'
import { LoadError, Pagination } from '../components/CollectionState'
import { TaskForm } from '../components/TaskForm'
import { statusLabels } from '../components/taskStatus'
import { DeleteDialog } from '../components/DeleteDialog'
import { Badge, Button, Card, Select, Spinner } from '../components/ui/Controls'
import { messageOf, useLoad } from '../useLoad'

export function TasksPage({ openCourses }: { openCourses: () => void }) {
  const [offset, setOffset] = useState(0)
  const [status, setStatus] = useState<TaskStatus | ''>('')
  const [courseId, setCourseId] = useState('')
  const [editor, setEditor] = useState<{ task: Task | null }>()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [deletion, setDeletion] = useState<{ task: Task; trigger: HTMLButtonElement }>()
  const heading = useRef<HTMLHeadingElement>(null)
  const id = useId()
  const loadTasks = useCallback(
    (signal: AbortSignal) => listTasks(offset, status, courseId, signal),
    [offset, status, courseId],
  )
  const tasks = useLoad(loadTasks)
  const courses = useLoad(listAllCourses)
  const ready = tasks.state.kind === 'ready' && courses.state.kind === 'ready'
  const disabled = !ready || pending || Boolean(editor)

  function filter(nextStatus: TaskStatus | '', nextCourse: string) {
    setStatus(nextStatus)
    setCourseId(nextCourse)
    setOffset(0)
    setError('')
  }

  async function change(action: () => Promise<unknown>, nextOffset = offset) {
    setPending(true)
    setError('')
    try {
      await action()
      setOffset(nextOffset)
      tasks.reload()
      return true
    } catch (failure) {
      setError(messageOf(failure))
      return false
    } finally {
      setPending(false)
    }
  }

  const loadError = tasks.state.kind === 'error'
    ? tasks.state.message
    : courses.state.kind === 'error' ? courses.state.message : null
  const filtered = Boolean(status || courseId)

  async function confirmDelete() {
    if (!deletion || tasks.state.kind !== 'ready') return
    const { task, trigger } = deletion
    const { items, limit } = tasks.state.data
    const nextOffset = items.length === 1 ? Math.max(0, offset - limit) : offset
    setDeletion(undefined)
    const removed = await change(() => deleteTask(task.id), nextOffset)
    requestAnimationFrame(() => (removed ? heading.current : trigger)?.focus())
  }

  return (
    <section>
      <div className="toolbar">
        <h2 ref={heading} tabIndex={-1}>Задачи</h2>
        <Button variant="primary" disabled={disabled} onClick={() => setEditor({ task: null })}>Создать задачу</Button>
      </div>
      <fieldset className="toolbar" disabled={disabled}>
        <Select id={`${id}-status`} label="Статус" value={status}
          onValueChange={(value) => filter(value as TaskStatus | '', courseId)}
          options={[{ value: '', label: 'Все' }, ...statusOptions]} />
        <Select id={`${id}-course`} label="Дисциплина" value={courseId}
          onValueChange={(value) => filter(status, value)}
          options={[{ value: '', label: 'Все' }, ...(courses.state.kind === 'ready'
            ? courses.state.data.map((course) => ({ value: String(course.id), label: course.name }))
            : [])]} />
        <Button onClick={() => filter('', '')}>Сбросить</Button>
      </fieldset>
      {editor && courses.state.kind === 'ready' && (
        courses.state.data.length ? (
          <TaskForm task={editor.task} courses={courses.state.data} close={() => setEditor(undefined)}
            saved={() => { setEditor(undefined); setError(''); tasks.reload() }} />
        ) : (
          <div className="toolbar">
            <p>Сначала создайте дисциплину.</p>
            <Button variant="primary" onClick={openCourses}>Создать дисциплину</Button>
            <Button onClick={() => setEditor(undefined)}>Отмена</Button>
          </div>
        )
      )}
      {loadError ? (
        <LoadError message={loadError} retry={() => { tasks.reload(); courses.reload() }} />
      ) : !ready && <Spinner label="Загружаем задачи и дисциплины…" />}
      {error && <p role="alert">{error}</p>}
      {tasks.state.kind === 'ready' && courses.state.kind === 'ready' && (
        <fieldset disabled={disabled}>
          {tasks.state.data.items.length === 0 ? (
            <Card title={filtered ? 'По выбранным фильтрам задач нет' : 'Пока нет задач'} actions={
              filtered
                ? <Button onClick={() => filter('', '')}>Сбросить фильтры</Button>
                : <Button variant="primary" onClick={() => setEditor({ task: null })}>Создать первую задачу</Button>
            }>
              <p>{filtered ? 'Измените фильтры или покажите все задачи.' : 'Добавьте задачу для учебной дисциплины.'}</p>
            </Card>
          ) : <TaskList page={tasks.state.data}
            names={new Map(courses.state.data.map((course) => [course.id, course.name]))}
            edit={(task) => setEditor({ task })}
            changeStatus={(task, value) => void change(() => updateTask(task.id, { status: value }))}
            remove={(task, trigger) => {
              trigger.focus()
              setDeletion({ task, trigger })
            }}
          />}
          <Pagination page={tasks.state.data} go={setOffset} />
        </fieldset>
      )}
      <DeleteDialog title="Удалить задачу?" name={deletion?.task.title ?? null}
        cancel={() => setDeletion(undefined)} confirm={() => void confirmDelete()} />
    </section>
  )
}

const statusOptions = taskStatuses.map((value) => ({ value, label: statusLabels[value] }))

function TaskList({ page, names, edit, changeStatus, remove }: {
  page: { items: Task[] }
  names: Map<number, string>
  edit: (task: Task) => void
  changeStatus: (task: Task, value: TaskStatus) => void
  remove: (task: Task, trigger: HTMLButtonElement) => void
}) {
  const id = useId()
  return (
    <ul className="records">
      {page.items.map((task) => (
        <li key={task.id}>
          <div className="record-heading">
            <strong>{task.title}</strong>
            <Badge status={task.status} />
            <span>{names.get(task.course_id) ?? `Дисциплина #${task.course_id}`} · {
              task.due_at ? new Date(task.due_at).toLocaleString() : 'Без срока'
            }</span>
          </div>
          {task.description && <p className="description">{task.description}</p>}
          <div className="toolbar">
            <Select id={`${id}-${task.id}`} label="Статус" value={task.status}
              onValueChange={(value) => changeStatus(task, value as TaskStatus)} options={statusOptions} />
            <Button size="sm" onClick={() => edit(task)}>Редактировать</Button>
            <Button size="sm" onClick={(event) => remove(task, event.currentTarget)}>Удалить</Button>
          </div>
        </li>
      ))}
    </ul>
  )
}
