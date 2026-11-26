import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import type { AdminSection } from '@/entities/admin/api'
import { useAdminSections } from '@/features/admin-training/api'
import {
  readSavedLesson,
  type SavedLessonNotice,
} from '@/features/admin-training/saved-lesson'
import { sectionIconTone } from '@/features/admin-training/section-tone'
import { getSectionMeta } from '@/features/training/section-meta'
import { isApiError } from '@/shared/api/api-error'
import { Icon } from '@/shared/ui/Icon'

function SectionsSkeleton() {
  return (
    <div aria-hidden className="mt-7 grid grid-cols-1 gap-6 lg:grid-cols-2">
      {[0, 1, 2, 3].map((i) => (
        <div
          key={i}
          className="h-64 animate-pulse rounded-card border border-border bg-surface p-6"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="size-10.5 rounded-sm bg-surface-sunken" />
              <div className="space-y-2">
                <div className="h-5 w-44 rounded bg-surface-sunken" />
                <div className="h-3.5 w-20 rounded bg-surface-sunken" />
              </div>
            </div>
            <div className="h-11 w-28 rounded-sm bg-surface-sunken" />
          </div>
          <div className="mt-5 space-y-2.5">
            <div className="h-14 rounded-sm bg-surface-muted" />
            <div className="h-14 rounded-sm bg-surface-muted" />
          </div>
        </div>
      ))}
    </div>
  )
}

function SectionsError({
  offline,
  showPrevious,
  onRetry,
}: {
  offline: boolean
  showPrevious: boolean
  onRetry: () => void
}) {
  return (
    <section
      role="alert"
      className={[
        'mt-7 flex flex-col items-center rounded-card border border-border bg-surface px-6 text-center',
        showPrevious ? 'py-4' : 'py-14',
      ].join(' ')}
    >
      <p className="text-section font-bold text-ink">
        {offline
          ? '인터넷 연결을 확인해 주세요'
          : '섹션 목록을 불러오지 못했어요'}
      </p>
      <p className="mt-2 text-body-sm text-ink-muted">
        {showPrevious
          ? '마지막으로 불러온 목록을 표시하고 있어요.'
          : offline
            ? '네트워크가 연결되면 다시 불러올 수 있어요.'
            : '잠시 뒤 다시 시도해 주세요.'}
      </p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-5 flex min-h-11 cursor-pointer items-center justify-center rounded-sm bg-ink px-5 text-body-sm font-bold text-surface transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
      >
        다시 불러오기
      </button>
    </section>
  )
}

function AdminSectionCard({ section }: { section: AdminSection }) {
  const code = section.code ?? ''
  const title = section.title ?? '훈련 섹션'
  const meta = getSectionMeta(code, title)
  const iconTone = sectionIconTone(code)
  const lessons = [...(section.lessons ?? [])].sort(
    (a, b) => (a.step ?? 0) - (b.step ?? 0),
  )
  const headingId = `admin-section-${section.id ?? code}`

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col rounded-card border border-border bg-surface p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span
            aria-hidden
            className={`flex size-10.5 shrink-0 items-center justify-center rounded-sm ${iconTone}`}
          >
            <Icon name={meta.icon} size={22} />
          </span>
          <div className="min-w-0">
            <h2 id={headingId} className="text-card-title font-bold text-ink">
              {title}
            </h2>
            <p className="mt-0.5 text-caption font-medium text-ink-muted tabular-nums">
              등록 레슨 {lessons.length}개
            </p>
          </div>
        </div>

        <Link
          to={`/admin/sections/${section.id}/new-lesson`}
          className="flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-sm bg-primary px-4 text-meta font-bold text-ink transition-transform hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink active:translate-y-px"
        >
          <span aria-hidden className="text-label leading-none">
            +
          </span>
          레슨 만들기
        </Link>
      </div>

      <hr className="my-4 border-surface-sunken" />

      {lessons.length === 0 ? (
        <p className="rounded-sm bg-surface-muted px-4 py-6 text-center text-body-sm text-ink-muted">
          아직 등록된 레슨이 없어요.
        </p>
      ) : (
        <ol aria-label={`${title} 레슨 목록`} className="flex flex-col gap-2">
          {lessons.map((lesson) => (
            <li
              key={lesson.id ?? lesson.step}
              className="flex items-start gap-3 rounded-sm bg-surface-muted px-3.5 py-2.5"
            >
              <span
                aria-label={`${lesson.step ?? 0}단계`}
                className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-accent-soft text-caption font-bold text-ink tabular-nums"
              >
                {lesson.step}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-body-sm font-bold text-ink">
                  {lesson.title}
                </p>
                {lesson.topic ? (
                  <p className="mt-0.5 text-caption text-ink-muted">
                    주제: {lesson.topic}
                  </p>
                ) : null}
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

/** 레슨 만들기(A-03)에서 저장하고 돌아왔을 때 보여 주는 안내. */
function SavedLessonBanner({
  notice,
  onClose,
}: {
  notice: SavedLessonNotice
  onClose: () => void
}) {
  const where = [
    notice.sectionTitle,
    notice.step !== null ? `${notice.step}단계` : '',
  ]
    .filter(Boolean)
    .join(' ')
  return (
    <div
      role="status"
      className="mt-6 flex items-center justify-between gap-4 rounded-card border border-primary bg-primary-soft px-5 py-3.5"
    >
      <p className="flex items-center gap-2.5 text-body-sm text-ink">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary">
          <Icon name="check" size={16} />
        </span>
        <span>
          <span className="font-bold">
            &lsquo;{notice.title}&rsquo; 레슨을 저장했어요.
          </span>{' '}
          {where ? `${where}에 추가됐고, ` : ''}아이 학습 경로에 바로 보여요.
        </span>
      </p>
      <button
        type="button"
        onClick={onClose}
        aria-label="저장 안내 닫기"
        className="flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-sm text-ink transition-colors hover:bg-primary/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
      >
        <Icon name="close" size={18} />
      </button>
    </div>
  )
}

/** A-02 훈련 섹션과 레슨 목록(/admin). */
export function AdminSectionsPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const [savedLesson, setSavedLesson] = useState(() =>
    readSavedLesson(location.state),
  )
  // 안내는 한 번만 보여 준다. 새로고침하거나 뒤로 왔을 때 다시 뜨지 않게 기록의 state 를 지운다.
  useEffect(() => {
    if (readSavedLesson(location.state)) {
      void navigate(
        { pathname: location.pathname, search: location.search },
        { replace: true, state: null },
      )
    }
  }, [location.state, location.pathname, location.search, navigate])

  const { data, isPending, isError, isPaused, error, refetch } =
    useAdminSections()
  const apiError = isApiError(error) ? error : null
  const networkError = apiError?.kind === 'network'
  const showSections =
    data !== undefined &&
    (!isError || networkError || (apiError?.status ?? 0) >= 500)

  const sections = data
    ? [...data].sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0))
    : []
  const totalLessons = sections.reduce(
    (sum, section) => sum + (section.lessons?.length ?? 0),
    0,
  )

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-hero font-bold tracking-tight text-ink">
          훈련 섹션과 레슨 목록
        </h1>

        {showSections ? (
          <div className="flex items-center gap-2.5 rounded-sm border border-border bg-surface px-3.5 py-2 text-meta tabular-nums">
            <span className="font-bold text-ink">
              전체 섹션 {sections.length}개
            </span>
            <span aria-hidden className="h-3 w-px bg-border" />
            <span className="font-medium text-ink-muted">
              등록 레슨 {totalLessons}개
            </span>
          </div>
        ) : null}
      </div>

      {savedLesson ? (
        <SavedLessonBanner
          notice={savedLesson}
          onClose={() => setSavedLesson(null)}
        />
      ) : null}

      {isPending && !isPaused ? (
        <>
          <p className="sr-only">섹션 목록을 불러오고 있어요</p>
          <SectionsSkeleton />
        </>
      ) : null}

      {isError || isPaused ? (
        <SectionsError
          offline={networkError || isPaused}
          showPrevious={showSections}
          onRetry={() => void refetch()}
        />
      ) : null}

      {showSections &&
        (sections.length === 0 ? (
          <section className="mt-7 rounded-card border border-border bg-surface px-6 py-16 text-center">
            <p className="text-section font-bold text-ink">
              등록된 훈련 섹션이 없어요
            </p>
            <p className="mt-2 text-body-sm text-ink-muted">
              서버에 섹션 데이터가 준비되면 여기에 표시돼요.
            </p>
          </section>
        ) : (
          <div className="mt-7 grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
            {sections.map((section) => (
              <AdminSectionCard
                key={section.id ?? section.code}
                section={section}
              />
            ))}
          </div>
        ))}
    </div>
  )
}
