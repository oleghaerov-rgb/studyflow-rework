import { ApiStatus } from '../components/ApiStatus'

export function HomePage() {
  return (
    <main className="page">
      <h1>StudyFlow</h1>
      <p className="subtitle">Учебный трекер заданий и дедлайнов</p>
      <ApiStatus />
    </main>
  )
}
