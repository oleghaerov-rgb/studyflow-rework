// Сгенерировано из docs/openapi.json командой npm run api:generate.

export type TaskStatus = 'todo' | 'in_progress' | 'done'

export interface ApiSchemas {
  HealthResponse: HealthResponse
  ReadinessResponse: ReadinessResponse
  ErrorResponse: ErrorResponse
  Course: Course
  CourseCreate: CourseCreate
  CourseUpdate: CourseUpdate
  CourseList: CourseList
  TaskStatus: TaskStatus
  Task: Task
  TaskCreate: TaskCreate
  TaskUpdate: TaskUpdate
  TaskList: TaskList
}
export interface HealthResponse {
  status: 'ok'
  version: string
  uptime_seconds: number
  timestamp: string
}
export interface ReadinessResponse {
  status: 'ok'
  database: 'ok'
}
export interface ErrorResponse {
  detail: string
  code:
    | 'validation_error'
    | 'bad_request'
    | 'not_found'
    | 'conflict'
    | 'method_not_allowed'
    | 'internal_error'
    | 'service_unavailable'
}
export interface Course {
  id: number
  name: string
}
export interface CourseCreate {
  /**
   * Сервер обрезает пробелы по краям и проверяет длину: 1–120 символов после обрезки.
   */
  name: string
}
export interface CourseUpdate {
  /**
   * Сервер обрезает пробелы по краям и проверяет длину: 1–120 символов после обрезки.
   */
  name?: string
}
export interface CourseList {
  items: Course[]
  total: number
  limit: number
  offset: number
}
export interface Task {
  id: number
  title: string
  description: string | null
  due_at: string | null
  status: TaskStatus
  course_id: number
  created_at: string
  updated_at: string
}
export interface TaskCreate {
  /**
   * Сервер обрезает пробелы по краям и проверяет длину: 1–200 символов после обрезки.
   */
  title: string
  description?: string | null
  /**
   * ISO 8601 с часовым поясом; хранится в UTC.
   */
  due_at?: string | null
  status?: 'todo' | 'in_progress' | 'done'
  course_id: number
}
export interface TaskUpdate {
  /**
   * Сервер обрезает пробелы по краям и проверяет длину: 1–200 символов после обрезки.
   */
  title?: string
  description?: string | null
  due_at?: string | null
  status?: TaskStatus
  course_id?: number
}
export interface TaskList {
  items: Task[]
  total: number
  limit: number
  offset: number
}
