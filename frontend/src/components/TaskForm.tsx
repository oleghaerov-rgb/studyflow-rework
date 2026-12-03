import { useId, useState } from 'react'
import type { FormEvent } from 'react'
import { createTask, taskStatuses, updateTask } from '../api/client'
import type { Course, Task, TaskFields, TaskStatus } from '../api/client'
import { messageOf } from '../useLoad'
import { statusLabels } from './taskStatus'
import { Button, Input, Select, Spinner } from './ui/Controls'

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
  const [submitted, setSubmitted] = useState(false)
  const id = useId()
  const length = Array.from(title.trim()).length
  const titleError = length > 200 ? 'Название должно содержать не более 200 символов'
    : submitted && length === 0 ? 'Введите название задачи' : undefined
  const courseError = submitted && !courseId ? 'Выберите дисциплину для задачи' : undefined
  const deadlineError = submitted && deadline && Number.isNaN(new Date(deadline).getTime())
    ? 'Проверьте дату и время дедлайна' : undefined

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    setSubmitted(true)
    const localDate = deadline ? new Date(deadline) : null
    const invalid = length < 1 || length > 200 ? 'title'
      : localDate && Number.isNaN(localDate.getTime()) ? 'deadline' : !courseId ? 'course' : null
    if (invalid) {
      document.getElementById(`${id}-${invalid}`)?.focus()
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
    <form className="editor" onSubmit={submit} noValidate aria-busy={pending}>
      <h3>{task ? 'Редактирование задачи' : 'Новая задача'}</h3>
      {error && <p role="alert">{error}</p>}
      <fieldset disabled={pending}>
        <Input id={`${id}-title`} label="Название *" required value={title}
          onValueChange={setTitle} hint={`${length} / 200`} error={titleError} />
        <div className="field">
          <label htmlFor={`${id}-description`}>Описание</label>
          <textarea id={`${id}-description`} value={description} onChange={(event) => setDescription(event.target.value)} />
        </div>
        <Input id={`${id}-deadline`} label="Дедлайн (локальное время)" type="datetime-local"
          value={deadline} onValueChange={setDeadline} error={deadlineError || undefined} />
        <Select id={`${id}-status`} label="Статус" value={status}
          onValueChange={(value) => setStatus(value as TaskStatus)}
          options={taskStatuses.map((value) => ({ value, label: statusLabels[value] }))} />
        <Select id={`${id}-course`} label="Дисциплина *" required value={courseId}
          onValueChange={setCourseId} error={courseError}
          options={[{ value: '', label: 'Выберите дисциплину' },
            ...courses.map((course) => ({ value: String(course.id), label: course.name }))]} />
        <div className="toolbar">
          <Button type="submit" variant="primary" loading={pending} loadingLabel="Сохраняем…">Сохранить</Button>
          <Button onClick={close}>Отмена</Button>
        </div>
      </fieldset>
      {pending && <Spinner label="Сохраняем задачу…" size="sm" />}
    </form>
  )
}
