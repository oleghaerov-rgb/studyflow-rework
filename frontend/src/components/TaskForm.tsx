import { useState } from 'react'
import type { FormEvent } from 'react'
import { createTask, taskStatuses, updateTask } from '../api/client'
import type { Course, Task, TaskFields, TaskStatus } from '../api/client'
import { messageOf } from '../useLoad'
import { statusLabels } from './taskStatus'

function localInput(utc: string | null | undefined) {
  if (!utc) return ''
  const date = new Date(utc)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}

export function TaskForm({ task, courses, close, saved }: {
  task: Task | null
  courses: Course[]
  close: () => void
  saved: () => void
}) {
  const [title, setTitle] = useState(task?.title ?? '')
  const [description, setDescription] = useState(task?.description ?? '')
  const [deadline, setDeadline] = useState(localInput(task?.due_at))
  const [status, setStatus] = useState<TaskStatus>(task?.status ?? 'todo')
  const [courseId, setCourseId] = useState(task ? String(task.course_id) : '')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const length = Array.from(title.trim()).length

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending || length < 1 || length > 200 || !courseId) return
    const localDate = deadline ? new Date(deadline) : null
    if (localDate && Number.isNaN(localDate.getTime())) {
      setError('Проверьте дату и время дедлайна')
      return
    }
    const fields: TaskFields = {
      title: title.trim(),
      description: task?.description === '' && description === '' ? '' : description || null,
      due_at: task && deadline === localInput(task.due_at)
        ? task.due_at
        : localDate?.toISOString() ?? null,
      status,
      course_id: Number(courseId),
    }
    setPending(true)
    setError('')
    try {
      if (task) {
        const changes = Object.fromEntries(
          Object.entries(fields).filter(([field, value]) => task[field as keyof TaskFields] !== value),
        ) as Partial<TaskFields>
        if (Object.keys(changes).length) await updateTask(task.id, changes)
      } else {
        await createTask(fields)
      }
      saved()
    } catch (failure) {
      setError(messageOf(failure))
      setPending(false)
    }
  }

  return (
    <form className="editor" onSubmit={submit}>
      <h3>{task ? 'Редактирование задачи' : 'Новая задача'}</h3>
      {error && <p role="alert">{error}</p>}
      <fieldset disabled={pending}>
        <label>Название *<input required value={title} onChange={(event) => setTitle(event.target.value)} />
          <small>{length} / 200{length > 200 ? ' — сократите название' : ''}</small>
        </label>
        <label>Описание<textarea value={description} onChange={(event) => setDescription(event.target.value)} /></label>
        <label>Дедлайн (локальное время)<input type="datetime-local" value={deadline} onChange={(event) => setDeadline(event.target.value)} /></label>
        <label>Статус<select value={status} onChange={(event) => setStatus(event.target.value as TaskStatus)}>
          {taskStatuses.map((value) => <option key={value} value={value}>{statusLabels[value]}</option>)}
        </select></label>
        <label>Дисциплина *<select required value={courseId} onChange={(event) => setCourseId(event.target.value)}>
          <option value="">Выберите дисциплину</option>
          {courses.map((course) => <option key={course.id} value={course.id}>{course.name}</option>)}
        </select></label>
        <div className="toolbar">
          <button type="submit" disabled={length < 1 || length > 200 || !courseId}>
            {pending ? 'Сохраняем…' : 'Сохранить'}
          </button>
          <button type="button" onClick={close}>Отмена</button>
        </div>
      </fieldset>
    </form>
  )
}
