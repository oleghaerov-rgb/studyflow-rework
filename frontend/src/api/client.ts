import type { ApiSchemas } from './schema.generated'

const apiPrefix = import.meta.env.VITE_API_PREFIX || '/api'

export type TaskStatus = ApiSchemas['TaskStatus']
export const taskStatuses = ['todo', 'in_progress', 'done'] as const satisfies readonly TaskStatus[]
export type Course = ApiSchemas['Course']
export type Task = ApiSchemas['Task']
export type TaskFields = Required<ApiSchemas['TaskCreate']>

export type Page<T> = Omit<ApiSchemas['TaskList'], 'items'> & { items: T[] }

async function request(path: string, options: RequestInit = {}): Promise<Response> {
  const headers = new Headers(options.headers)
  headers.set('Accept', 'application/json')
  if (options.body) headers.set('Content-Type', 'application/json')
  const response = await fetch(`${apiPrefix}/${path}`, { ...options, headers })

  if (!response.ok) {
    const data: Partial<ApiSchemas['ErrorResponse']> | null = await response.json().catch(() => null)
    throw new Error(typeof data?.detail === 'string' ? data.detail : `HTTP ${response.status}`)
  }
  return response
}

async function json<T>(path: string, options?: RequestInit): Promise<T> {
  return (await request(path, options)).json() as Promise<T>
}

export const fetchHealth = (signal?: AbortSignal) => json<ApiSchemas['HealthResponse']>('health', { signal })

export const listCourses = (offset: number, signal?: AbortSignal, limit = 20) =>
  json<ApiSchemas['CourseList']>(`courses?limit=${limit}&offset=${offset}`, { signal })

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
  return json<ApiSchemas['TaskList']>(`tasks?${query}`, { signal })
}

export const saveCourse = (name: ApiSchemas['CourseCreate']['name'], id?: number) =>
  json<Course>(id === undefined ? 'courses' : `courses/${id}`, {
    method: id === undefined ? 'POST' : 'PATCH',
    body: JSON.stringify({ name }),
  })

export const createTask = (fields: ApiSchemas['TaskCreate']) =>
  json<Task>('tasks', { method: 'POST', body: JSON.stringify(fields) })

export const updateTask = (id: number, fields: ApiSchemas['TaskUpdate']) =>
  json<Task>(`tasks/${id}`, { method: 'PATCH', body: JSON.stringify(fields) })

export async function deleteCourse(id: number): Promise<void> {
  await request(`courses/${id}`, { method: 'DELETE' })
}

export async function deleteTask(id: number): Promise<void> {
  await request(`tasks/${id}`, { method: 'DELETE' })
}
