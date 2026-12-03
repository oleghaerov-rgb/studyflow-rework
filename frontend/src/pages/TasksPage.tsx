import { useCallback, useState } from 'react'
import { deleteTask, listAllCourses, listTasks, taskStatuses, updateTask } from '../api/client'
import type { Task, TaskStatus } from '../api/client'
import { LoadError, Pagination } from '../components/CollectionState'
import { TaskForm } from '../components/TaskForm'
import { statusLabels } from '../components/taskStatus'
import { messageOf, useLoad } from '../useLoad'

export function TasksPage({ openCourses }: { openCourses: () => void }) {
  const [offset, setOffset] = useState(0)
  const [status, setStatus] = useState<TaskStatus | ''>('')
  const [courseId, setCourseId] = useState('')
  const [editor, setEditor] = useState<{ task: Task | null }>()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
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
    } catch (failure) {
      setError(messageOf(failure))
    } finally {
      setPending(false)
    }
  }

  const loadError = tasks.state.kind === 'error'
    ? tasks.state.message
    : courses.state.kind === 'error' ? courses.state.message : null

  return (
    <section>
      <div className="toolbar">
        <h2>Задачи</h2>
        <button disabled={disabled} onClick={() => setEditor({ task: null })}>Создать задачу</button>
      </div>
      <fieldset className="toolbar" disabled={disabled}>
        <label>Статус<select value={status} onChange={(event) => filter(event.target.value as TaskStatus | '', courseId)}>
          <option value="">Все</option>
          {taskStatuses.map((value) => <option key={value} value={value}>{statusLabels[value]}</option>)}
        </select></label>
        <label>Дисциплина<select value={courseId} onChange={(event) => filter(status, event.target.value)}>
          <option value="">Все</option>
          {courses.state.kind === 'ready' && courses.state.data.map((course) => (
            <option key={course.id} value={course.id}>{course.name}</option>
          ))}
        </select></label>
        <button onClick={() => filter('', '')}>Сбросить</button>
      </fieldset>
      <p className="hint">Фильтры отправляются в API. Применение на сервере оставлено для эксперимента.</p>
      {editor && courses.state.kind === 'ready' && (
        courses.state.data.length ? (
          <TaskForm task={editor.task} courses={courses.state.data} close={() => setEditor(undefined)}
            saved={() => { setEditor(undefined); setError(''); tasks.reload() }} />
        ) : (
          <div className="toolbar">
            <p>Сначала создайте дисциплину.</p>
            <button onClick={openCourses}>Создать дисциплину</button>
            <button onClick={() => setEditor(undefined)}>Отмена</button>
          </div>
        )
      )}
      {loadError ? (
        <LoadError message={loadError} retry={() => { tasks.reload(); courses.reload() }} />
      ) : !ready && <p role="status">Загружаем задачи и дисциплины…</p>}
      {error && <p role="alert">{error}</p>}
      {tasks.state.kind === 'ready' && courses.state.kind === 'ready' && (
        <fieldset disabled={disabled}>
          <TaskList page={tasks.state.data}
            names={new Map(courses.state.data.map((course) => [course.id, course.name]))}
            edit={(task) => setEditor({ task })}
            changeStatus={(task, value) => void change(() => updateTask(task.id, { status: value }))}
            remove={(task) => {
              if (!window.confirm(`Удалить задачу «${task.title}»?`)) return
              const nextOffset = tasks.state.kind === 'ready' && tasks.state.data.items.length === 1
                ? Math.max(0, offset - tasks.state.data.limit) : offset
              void change(() => deleteTask(task.id), nextOffset)
            }}
          />
          <Pagination page={tasks.state.data} go={setOffset} />
        </fieldset>
      )}
    </section>
  )
}

function TaskList({ page, names, edit, changeStatus, remove }: {
  page: { items: Task[] }
  names: Map<number, string>
  edit: (task: Task) => void
  changeStatus: (task: Task, value: TaskStatus) => void
  remove: (task: Task) => void
}) {
  if (!page.items.length) return <p>В этом списке пока нет задач.</p>
  return (
    <ul className="records">
      {page.items.map((task) => (
        <li key={task.id}>
          <div className="record-heading">
            <strong>{task.title}</strong>
            <span>{names.get(task.course_id) ?? `Дисциплина #${task.course_id}`} · {
              task.due_at ? new Date(task.due_at).toLocaleString() : 'Без срока'
            }</span>
          </div>
          {task.description && <p className="description">{task.description}</p>}
          <div className="toolbar">
            <label>Статус<select value={task.status} onChange={(event) => changeStatus(task, event.target.value as TaskStatus)}>
              {taskStatuses.map((value) => <option key={value} value={value}>{statusLabels[value]}</option>)}
            </select></label>
            <button onClick={() => edit(task)}>Редактировать</button>
            <button onClick={() => remove(task)}>Удалить</button>
          </div>
        </li>
      ))}
    </ul>
  )
}
