import { useState } from 'react'
import { ApiStatus } from '../components/ApiStatus'
import { Button } from '../components/ui/Controls'
import { CoursesPage } from './CoursesPage'
import { TasksPage } from './TasksPage'

export function HomePage() {
  const [page, setPage] = useState<'tasks' | 'courses'>('tasks')
  return (
    <main className="page">
      <h1>StudyFlow</h1>
      <p className="subtitle">Учебный трекер заданий и дедлайнов</p>
      <ApiStatus />
      <nav className="toolbar" aria-label="Разделы StudyFlow">
        <Button aria-pressed={page === 'tasks'} onClick={() => setPage('tasks')}>Задачи</Button>
        <Button aria-pressed={page === 'courses'} onClick={() => setPage('courses')}>Дисциплины</Button>
      </nav>
      {page === 'tasks' ? <TasksPage openCourses={() => setPage('courses')} /> : <CoursesPage />}
    </main>
  )
}
