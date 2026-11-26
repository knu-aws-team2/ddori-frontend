import { Link, useParams } from 'react-router'
import { paths } from '@/shared/lib/paths'
import { Icon } from '@/shared/ui/Icon'

/**
 * 레슨 만들기와 문제 검수(/admin/sections/:sectionId/new-lesson) 자리.
 * 실제 생성과 검수 흐름은 다음 이슈(#61)에서 구현한다.
 */
export function AdminNewLessonPlaceholderPage() {
  const { sectionId } = useParams()

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link
          to={paths.adminHome}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-sm border border-border bg-surface px-3.5 text-meta font-medium text-ink transition-colors hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        >
          <Icon name="back" size={16} />
          목록으로
        </Link>
      </div>

      <section className="rounded-card border border-border bg-surface px-8 py-14 text-center">
        <h1 className="text-section font-bold text-ink">
          레슨 만들기와 문제 검수
        </h1>
        <p className="mt-2 text-body-sm text-ink-muted">
          선택한 섹션(번호 {sectionId})의 문제 생성과 검수 화면이 여기에서
          열려요.
        </p>
      </section>
    </div>
  )
}
