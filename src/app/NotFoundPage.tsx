import { Link } from 'react-router'

export function NotFoundPage() {
  return (
    <main className="py-6">
      <h1 className="text-2xl font-bold">페이지를 찾을 수 없어요</h1>
      <Link to="/" className="mt-4 inline-block underline">
        처음으로
      </Link>
    </main>
  )
}
