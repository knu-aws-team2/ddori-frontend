import { useSearchParams } from 'react-router'

/**
 * S-02 보호자 로그인(/login), S-03 아이 연결 코드 로그인(/login?role=child).
 * 역할 토글(Segmented/역할)이 ?role 을 바꾼다. 화면 이슈에서 채운다.
 */
export function LoginPage() {
  const [searchParams] = useSearchParams()
  const isChild = searchParams.get('role') === 'child'
  return (
    <main className="py-6">
      <h1 className="text-2xl font-bold">
        {isChild ? '아이 로그인' : '보호자 로그인'}
      </h1>
      <p className="mt-2 text-ink-muted">준비 중</p>
    </main>
  )
}
