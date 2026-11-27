import { useEffect, useState } from 'react'
import {
  Link,
  Navigate,
  useLocation,
  useNavigate,
  useParams,
} from 'react-router'
import type { LessonSummary, TrainingSection } from '@/entities/training/api'
import { useChildBadges } from '@/entities/badge/api'
import { useTrainingSections } from '@/features/training/api'
import { getSectionMeta } from '@/features/training/section-meta'
import {
  badgeOfSection,
  sectionProgress,
  type SectionProgress,
} from '@/features/training/section-progress'
import {
  readStampState,
  type StampState,
} from '@/features/training/stamp-state'
import { BadgeArt } from '@/features/training/ui/BadgeArt'
import { LoadError } from '@/features/training/ui/LoadError'
import { LockChecking } from '@/features/training/ui/LockChecking'
import { Stamps } from '@/features/training/ui/Stamps'
import { useLearningLock } from '@/features/training/use-learning-lock'
import { paths } from '@/shared/lib/paths'
import { isApiError } from '@/shared/api/api-error'
import { Icon } from '@/shared/ui/Icon'

const focusRing =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink'

function TopBar({ title }: { title: string }) {
  return (
    <div className="flex min-h-14 items-center gap-2.5">
      <Link
        to="/child/learn"
        aria-label="학습으로 돌아가기"
        className={`flex size-10.5 shrink-0 items-center justify-center rounded-full bg-surface-muted text-ink transition-transform active:translate-y-px ${focusRing}`}
      >
        <Icon name="back" size={22} />
      </Link>
      <h1 className="min-w-0 font-display text-section leading-snug text-ink">
        {title}
      </h1>
    </div>
  )
}

function BadgeBanner({
  section,
  progress,
  stampedIndex,
  badgeJustEarned,
}: {
  section: TrainingSection
  progress: SectionProgress
  /** 방금 찍힌 도장 칸. 없으면 효과 없음 */
  stampedIndex?: number
  /** 방금 찍은 도장으로 배지를 받았으면 도장이 앉고 잠깐 쉰 뒤(1400ms) 배지가 튀어나온다 */
  badgeJustEarned?: boolean
}) {
  const code = section.code ?? ''
  const name = getSectionMeta(code, section.title).badge.name
  const left = progress.required - progress.stamps
  return (
    <section
      className={`mt-2.5 flex items-center gap-3 rounded-card px-4 py-3 ${
        progress.earned ? 'bg-accent-soft' : 'bg-surface-muted'
      } ${
        stampedIndex === undefined
          ? ''
          : 'animate-stamp-jolt motion-reduce:animate-none'
      }`}
    >
      <span
        className={
          badgeJustEarned
            ? 'shrink-0 animate-pop-in motion-reduce:animate-none'
            : 'shrink-0'
        }
        style={badgeJustEarned ? { animationDelay: '1400ms' } : undefined}
      >
        <BadgeArt code={code} earned={progress.earned} size={64} />
      </span>
      <div className="min-w-0">
        <h2 className="font-display text-title-sm leading-snug text-balance text-ink">
          {progress.earned
            ? `${name} 배지를 받았어요!`
            : `레슨 ${left}개를 더 하면 ${name} 배지!`}
        </h2>
        {progress.earned ? (
          <p className="text-meta text-ink-muted">
            레슨 {progress.required}개를 끝내서 받았어요
          </p>
        ) : null}
        <Stamps
          filled={progress.stamps}
          total={progress.required}
          size="sm"
          stampedIndex={stampedIndex}
          className="mt-1"
        />
      </div>
    </section>
  )
}

// 레슨 행은 Figma Step/행동카드(48:137, src/shared/ui/StepCard)와 같은 크기, 여백, 색을 쓴다.
// StepCard는 눌러서 완료를 켜고 끄는 버튼이라, 링크와 잠김 상태가 있는 레슨 행은 모양만 맞춘다.
const row =
  'flex min-h-11 items-center gap-3 rounded-lg p-3 font-display text-title-sm leading-normal'
const circle = 'flex size-9.5 shrink-0 items-center justify-center rounded-full'

function LessonRow({ lesson }: { lesson: LessonSummary }) {
  if (lesson.status === 'LOCKED') {
    return (
      <li className={`${row} bg-surface-sunken`}>
        <span className={`${circle} bg-surface-idle text-ink-subtle`}>
          <Icon name="lock" size={20} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-ink-subtle">{lesson.title}</span>
          <span className="block font-sans text-meta text-ink-muted">
            앞 레슨을 하면 열려요
          </span>
        </span>
      </li>
    )
  }

  if (lesson.status === 'COMPLETED') {
    return (
      <li>
        <Link
          to={`/child/learn/lessons/${lesson.id}`}
          aria-label={`${lesson.title}, 다 했어요. 다시 하기`}
          className={`${row} bg-primary-soft transition-transform active:translate-y-px ${focusRing}`}
        >
          <span className={`${circle} bg-primary text-surface`}>
            <Icon name="check" size={20} />
          </span>
          <span className="min-w-0 flex-1 text-ink-muted">{lesson.title}</span>
          <span className="font-sans text-body-sm font-bold text-primary-strong">
            다시 하기
          </span>
        </Link>
      </li>
    )
  }

  return (
    <li>
      <Link
        to={`/child/learn/lessons/${lesson.id}`}
        aria-label={`${lesson.isNew ? '새 레슨 ' : ''}${lesson.title}, 지금 하기`}
        className={`${row} bg-accent-soft ring-2 ring-accent ring-inset transition-transform active:translate-y-px ${focusRing}`}
      >
        <span className={`${circle} bg-accent text-ink`}>{lesson.step}</span>
        <span className="min-w-0 flex-1">
          <span className="block text-ink">{lesson.title}</span>
          {lesson.isNew ? (
            <span className="mt-0.5 inline-block rounded-full bg-ink px-2 font-sans text-caption font-bold text-surface">
              새 레슨
            </span>
          ) : null}
        </span>
        <span className="flex h-10.5 items-center rounded-sm bg-accent px-4 font-display text-card-title text-ink shadow-raised">
          시작
        </span>
      </Link>
    </li>
  )
}

function SectionDetail({
  code,
  stamp,
}: {
  code: string | undefined
  stamp: StampState | null
}) {
  const { data, isPending, isError, isPaused, error, refetch, dataUpdatedAt } =
    useTrainingSections()
  const { data: badges, dataUpdatedAt: badgesUpdatedAt } = useChildBadges()
  const [openedAt] = useState(() => Date.now())

  if (isPending && isPaused) {
    return (
      <>
        <TopBar title="훈련" />
        <LoadError offline onRetry={() => void refetch()} />
      </>
    )
  }

  if (isPending) {
    return (
      <div className="mt-2 flex flex-col gap-2">
        <p className="sr-only">레슨을 불러오고 있어요</p>
        <div
          aria-hidden
          className="h-14 animate-pulse rounded-input bg-surface-sunken"
        />
        <div
          aria-hidden
          className="h-22 animate-pulse rounded-card bg-surface-sunken"
        />
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            aria-hidden
            className="h-15 animate-pulse rounded-lg bg-surface-sunken"
          />
        ))}
      </div>
    )
  }

  if (isError) {
    return (
      <>
        <TopBar title="훈련" />
        <LoadError
          offline={isApiError(error) && error.kind === 'network'}
          onRetry={() => void refetch()}
        />
      </>
    )
  }

  const section = data.find((s) => s.code === code)
  if (!section) {
    return (
      <>
        <TopBar title="훈련" />
        <section className="mt-5 rounded-hero bg-surface-muted px-6 py-10 text-center">
          <p className="font-display text-section text-ink">
            이 훈련을 찾지 못했어요
          </p>
          <p className="mt-1 text-body-sm text-ink-muted">
            학습으로 돌아가서 다시 골라 주세요.
          </p>
        </section>
      </>
    )
  }

  const progress = sectionProgress(section, badgeOfSection(badges, section))
  // 레슨을 끝내고 돌아오면 먼저 예전 목록이 보이고 곧 새로 받아 온다(완료할 때 무효화했다).
  // 이 화면을 연 뒤 받은 목록에서 그 레슨이 끝난 것으로 나와야 도장을 찍어, 엉뚱한 칸이 찍히지 않는다.
  // 한 번 찍히면 그 뒤에 다시 받아 와도(창 포커스 등) 그대로라 또 찍히지 않는다.
  // 배지를 이미 받은 섹션은 도장이 더 늘지 않으므로, 이번에 배지를 받은 경우만 마지막 칸을 찍는다.
  const stamped =
    stamp !== null &&
    dataUpdatedAt >= openedAt &&
    badgesUpdatedAt >= openedAt &&
    section.lessons?.some(
      (l) => l.id === stamp.stampedLessonId && l.status === 'COMPLETED',
    ) === true &&
    progress.stamps > 0 &&
    (!progress.earned || stamp.badgeEarned)
  const lessons = [...(section.lessons ?? [])].sort(
    (a, b) => (a.step ?? 0) - (b.step ?? 0),
  )
  const completedCount = section.completedLessonCount ?? 0

  return (
    <>
      <TopBar title={section.title ?? '훈련'} />
      <BadgeBanner
        section={section}
        progress={progress}
        stampedIndex={stamped ? progress.stamps - 1 : undefined}
        badgeJustEarned={stamped && stamp.badgeEarned}
      />

      <div className="flex items-baseline justify-between px-2 pt-5 pb-1">
        <h2 className="font-display text-section text-ink">레슨</h2>
        {completedCount > 0 ? (
          <p className="text-meta text-ink-muted">{completedCount}개 했어요</p>
        ) : null}
      </div>
      <ol aria-label="레슨 목록" className="flex flex-col gap-2">
        {lessons.map((lesson) => (
          <LessonRow key={lesson.id} lesson={lesson} />
        ))}
      </ol>

      {/* 레슨은 관리자가 계속 더한다(SYSTEM-03). 3개가 끝이 아니라는 걸 보여 준다. */}
      <p className="mt-2 flex items-center gap-2.5 rounded-lg border-2 border-dashed border-border px-4 py-3 text-body-sm text-ink-muted">
        <Icon name="bulb" size={22} className="text-ink-subtle" />새 레슨이 계속
        생겨요. 생기면 여기에 나와요.
      </p>
    </>
  )
}

/** 재난 상세(/child/learn/sections/:sectionCode). 배지 진행과 레슨 목록. */
export function ChildLearnSectionPage() {
  const { sectionCode } = useParams()
  const lock = useLearningLock()
  const location = useLocation()
  const navigate = useNavigate()
  // 레슨 결과에서 넘어온 "방금 찍힌 도장"은 처음 한 번만 읽는다.
  const [stamp] = useState(() => readStampState(location.state))

  // 새로고침, 뒤로 가기로 다시 왔을 때 또 찍히지 않게 기록의 state 를 비운다.
  // 잠겨 있으면 아래 <Navigate> 가 홈으로 보내므로 겹치지 않게 비우지 않는다.
  useEffect(() => {
    if (lock !== 'locked' && readStampState(location.state)) {
      void navigate(location.pathname + location.search, {
        replace: true,
        state: null,
      })
    }
  }, [lock, location, navigate])

  return (
    <main className="pt-6 pb-4">
      {lock === 'loading' ? (
        <>
          <TopBar title="훈련" />
          <LockChecking />
        </>
      ) : lock === 'locked' ? (
        <Navigate to={paths.childHome} replace />
      ) : (
        <SectionDetail code={sectionCode} stamp={stamp} />
      )}
    </main>
  )
}
