import { Link } from 'react-router'
import { paths } from '@/shared/lib/paths'

/** 관리자 경로(/admin/**) 안의 404 화면. */
export function AdminNotFoundPage() {
  return (
    <section className="rounded-card border border-border bg-surface px-8 py-16 text-center">
      <h1 className="text-section font-bold text-ink">
        페이지를 찾을 수 없어요
      </h1>
      <p className="mt-2 text-body-sm text-ink-muted">
        주소를 다시 확인하거나 훈련 관리 목록으로 돌아가 주세요.
      </p>
      <Link
        to={paths.adminHome}
        className="mt-6 inline-flex min-h-11 items-center justify-center rounded-sm bg-ink px-5 text-body-sm font-bold text-surface transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
      >
        훈련 관리로 돌아가기
      </Link>
    </section>
  )
}
