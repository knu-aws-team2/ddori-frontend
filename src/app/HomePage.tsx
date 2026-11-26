import { Link } from 'react-router'

export function HomePage() {
  return (
    <main className="py-6">
      <h1 className="text-2xl font-bold">또리</h1>
      <nav className="mt-4 flex flex-col gap-3 underline">
        <Link to="/child">아이 화면</Link>
        <Link to="/guardian">보호자 화면</Link>
        <Link to="/admin">관리자 화면</Link>
      </nav>
    </main>
  )
}
