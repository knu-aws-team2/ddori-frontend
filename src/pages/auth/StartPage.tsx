import { Link } from 'react-router'

/** S-01 시작화면(/). 화면 이슈에서 채운다. 그때까지 개발용으로 역할 화면 링크를 둔다. */
export function StartPage() {
  return (
    <main className="py-6">
      <h1 className="text-2xl font-bold">또리</h1>
      <p className="mt-2 text-ink-muted">준비 중</p>
      <nav className="mt-4 flex flex-col gap-3 underline">
        <Link to="/child">아이 화면</Link>
        <Link to="/guardian">보호자 화면</Link>
      </nav>
    </main>
  )
}
