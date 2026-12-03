export interface HealthResponse {
  status: 'ok'
}

export const taskStatuses = ['todo', 'in_progress', 'done'] as const
export type TaskStatus = (typeof taskStatuses)[number]

export interface Course {
  id: number
  name: string
}

export interface TaskFields {
  title: string
  description: string | null
  due_at: string | null
  status: TaskStatus
  course_id: number
}

export interface Task extends TaskFields {
  id: number
  created_at: string
  updated_at: string
}

export interface Page<T> {
  items: T[]
  total: number
  limit: number
  offset: number
}

interface ApiError {
  detail: string
  code: string
}

async function request(path: string, options: RequestInit = {}): Promise<Response> {
  const headers = new Headers(options.headers)
  headers.set('Accept', 'application/json')
  if (options.body) headers.set('Content-Type', 'application/json')
  const response = await fetch(`/api/${path}`, { ...options, headers })

  if (!response.ok) {
    const data: Partial<ApiError> | null = await response.json().catch(() => null)
    throw new Error(typeof data?.detail === 'string' ? data.detail : `HTTP ${response.status}`)
  }
  return response
}

async function json<T>(path: string, options?: RequestInit): Promise<T> {
  return (await request(path, options)).json() as Promise<T>
}

export const fetchHealth = (signal?: AbortSignal) => json<HealthResponse>('health', { signal })

export const listCourses = (offset: number, signal?: AbortSignal, limit = 20) =>
  json<Page<Course>>(`courses?limit=${limit}&offset=${offset}`, { signal })

export async function listAllCourses(signal: AbortSignal): Promise<Course[]> {
  const courses: Course[] = []
  for (let offset = 0; ; offset += 100) {
    const page = await listCourses(offset, signal, 100)
    courses.push(...page.items)
    if (offset + page.items.length >= page.total || page.items.length === 0) return courses
  }
}

export const listTasks = (
  offset: number,
  status: TaskStatus | '',
  courseId: string,
  signal: AbortSignal,
) => {
  const query = new URLSearchParams({ limit: '20', offset: String(offset) })
  if (status) query.set('status', status)
  if (courseId) query.set('course_id', courseId)
  return json<Page<Task>>(`tasks?${query}`, { signal })
}

export const saveCourse = (name: string, id?: number) =>
  json<Course>(id === undefined ? 'courses' : `courses/${id}`, {
    method: id === undefined ? 'POST' : 'PATCH',
    body: JSON.stringify({ name }),
  })

export const createTask = (fields: TaskFields) =>
  json<Task>('tasks', { method: 'POST', body: JSON.stringify(fields) })

export const updateTask = (id: number, fields: Partial<TaskFields>) =>
  json<Task>(`tasks/${id}`, { method: 'PATCH', body: JSON.stringify(fields) })

export async function deleteCourse(id: number): Promise<void> {
  await request(`courses/${id}`, { method: 'DELETE' })
}

export async function deleteTask(id: number): Promise<void> {
  await request(`tasks/${id}`, { method: 'DELETE' })
}
