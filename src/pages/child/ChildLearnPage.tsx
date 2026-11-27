import { Link } from 'react-router'
import { useChildMe } from '@/entities/child/api'
import { useChildBadges } from '@/entities/badge/api'
import { useTrainingSections } from '@/features/training/api'
import {
  badgeOfSection,
  sectionProgress,
} from '@/features/training/section-progress'
import { LoadError } from '@/features/training/ui/LoadError'
import { LockChecking } from '@/features/training/ui/LockChecking'
import { LockedCard } from '@/features/training/ui/LockedCard'
import { SectionCard } from '@/features/training/ui/SectionCard'
import { useLearningLock } from '@/features/training/use-learning-lock'
import { isApiError } from '@/shared/api/api-error'
import { Bubble } from '@/shared/ui/Bubble'
import { Header } from '@/shared/ui/Header'
import { Icon } from '@/shared/ui/Icon'

// 내 정보를 받기 전에는 다른 이름이 잠깐 보이지 않게 빈칸을 둔다. 빈 문자열이면 줄 높이가 사라져 nbsp 를 쓴다.
const BLANK = '\u00A0'

function AskLink() {
  return (
    <div className="flex h-full items-center justify-end">
      <Link
        to="/child/learn/ask"
        aria-label="또또에게 묻기"
        className="flex h-11 items-center gap-1.5 rounded-full bg-primary-soft px-3.5 font-display text-label whitespace-nowrap text-ink transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink active:translate-y-px"
      >
        <Icon name="chat" size={18} className="text-primary-strong" />
        물어보기
      </Link>
    </div>
  )
}

function BoardSkeleton() {
  return (
    <div aria-hidden className="mt-3 grid grid-cols-2 gap-3">
      {[0, 1, 2, 3].map((i) => (
        <div
          key={i}
          className="h-58 animate-pulse rounded-card bg-surface-sunken"
        />
      ))}
    </div>
  )
}

function SectionBoard() {
  const { data, isPending, isError, isPaused, error, refetch } =
    useTrainingSections()
  // 배지 API가 늦거나 실패해도 판은 섹션 완료 수로 그린다(section-progress).
  const { data: badges } = useChildBadges()

  if (isPending && isPaused) {
    return <LoadError offline onRetry={() => void refetch()} />
  }

  if (isPending) {
    return (
      <>
        <p className="sr-only">훈련을 불러오고 있어요</p>
        <BoardSkeleton />
      </>
    )
  }

  if (isError) {
    return (
      <LoadError
        offline={isApiError(error) && error.kind === 'network'}
        onRetry={() => void refetch()}
      />
    )
  }

  if (data.length === 0) {
    return (
      <section className="mt-5 rounded-hero bg-surface-muted px-6 py-10 text-center">
        <p className="font-display text-section text-ink">아직 훈련이 없어요</p>
        <p className="mt-1 text-body-sm text-ink-muted">곧 새 훈련이 생겨요.</p>
      </section>
    )
  }

  const sections = [...data].sort(
    (a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0),
  )

  return (
    <>
      <Bubble className="mt-1">레슨마다 도장을 찍어 줄게!</Bubble>
      <ul aria-label="재난별 훈련" className="mt-3 grid grid-cols-2 gap-3">
        {sections.map((section) => (
          <SectionCard
            key={section.code ?? section.id}
            section={section}
            progress={sectionProgress(section, badgeOfSection(badges, section))}
          />
        ))}
      </ul>
    </>
  )
}

/** K-05~K-07 학습(/child/learn). 재난별 배지 모으기판. 카드를 누르면 재난 상세로 간다. */
export function ChildLearnPage() {
  const lock = useLearningLock()
  const { data: me } = useChildMe()
  const name = me?.name ?? BLANK
  const badge =
    me?.level !== undefined && me?.levelTitle
      ? `LV.${me.level} ${me.levelTitle}`
      : BLANK

  return (
    <main className="pt-7.5 pb-4">
      {/* 재난 중 잠긴 화면에는 등급 배지를 두지 않는다(#88). 잠금을 확인하는 동안은 글자 없이 자리만 둔다. */}
      <Header
        role="child"
        name={name}
        badge={
          lock === 'locked' ? undefined : lock === 'loading' ? BLANK : badge
        }
      >
        <AskLink />
      </Header>
      <h1 className="sr-only">학습</h1>
      {lock === 'loading' ? (
        <LockChecking />
      ) : lock === 'locked' ? (
        <LockedCard />
      ) : (
        <SectionBoard />
      )}
    </main>
  )
}
