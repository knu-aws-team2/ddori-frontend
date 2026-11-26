import { Link, useRouteError } from 'react-router'

export function RouteErrorPage() {
  // 오류 내용은 화면에 노출하지 않는다. 개발 중 로그는 React Router 가 남긴다.
  useRouteError()
  return (
    <main className="py-6">
      <h1 className="text-2xl font-bold">문제가 생겼어요</h1>
      <Link to="/" className="mt-4 inline-block underline">
        처음으로
      </Link>
    </main>
  )
}
