import { Link } from 'react-router'
import type { TrainingSection } from '@/entities/training/api'
import { getSectionMeta } from '@/features/training/section-meta'
import type { SectionProgress } from '@/features/training/section-progress'
import { BadgeArt } from '@/features/training/ui/BadgeArt'
import { Stamps } from '@/features/training/ui/Stamps'
import { Icon } from '@/shared/ui/Icon'

const focusRing =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink'

function cardLabel(section: TrainingSection, progress: SectionProgress) {
  const code = section.code ?? ''
  const title = section.title ?? ''
  const group = section.disasterGroup ?? title
  const badgeName = getSectionMeta(code, title).badge.name
  if (progress.earned) return `${group}, ${badgeName} 배지를 받았어요`
  const left = progress.required - progress.stamps
  return `${group}, ${badgeName} 배지까지 레슨 ${left}개 남았어요`
}

const actionText = {
  new: '새 레슨 도착!',
  continue: '이어 하기',
  start: '시작하기',
} as const

type SectionCardProps = {
  section: TrainingSection
  progress: SectionProgress
}

/**
 * 학습 탭 배지 모으기판의 칸 하나. 카드를 누르면 재난 상세로, 아래 버튼을 누르면 다음 레슨이 바로 열린다.
 * 카드에는 숫자를 쓰지 않는다. 레슨 수는 재난 상세에서 보여 준다.
 */
export function SectionCard({ section, progress }: SectionCardProps) {
  const { state, nextLesson } = progress
  const highlighted = state === 'new'
  const code = section.code ?? ''
  const group = section.disasterGroup ?? section.title ?? ''

  return (
    // isolate 로 카드 안에 쌓임 맥락을 가둬, 내부 버튼의 z-10 이 탭바 등 페이지 레이어로 새지 않게 한다.
    // 카드도 누를 수 있다는 걸 보이려고 아래에 턱을 두고, 카드(버튼 말고)를 누르면 턱만큼 내려간다.
    <li
      className={`relative isolate flex h-58 flex-col items-center rounded-card px-2.5 py-4 text-center motion-safe:transition-[translate,box-shadow] motion-safe:duration-100 motion-safe:ease-snappy motion-safe:has-[[data-card-link]:active]:translate-y-1 ${
        highlighted
          ? 'bg-accent-soft shadow-ledge-accent ring-3 ring-accent ring-inset has-[[data-card-link]:active]:shadow-ledge-accent-pressed'
          : 'bg-surface shadow-ledge-card ring-2 ring-line ring-inset has-[[data-card-link]:active]:shadow-ledge-card-pressed'
      }`}
    >
      <Link
        to={`/child/learn/sections/${code}`}
        aria-label={cardLabel(section, progress)}
        data-card-link
        className={`flex flex-col items-center after:absolute after:inset-0 after:rounded-card focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-ink`}
      >
        {/* 안에 레슨 목록이 있다는 표시. 위치는 li 기준이다. */}
        <span
          aria-hidden
          className={`absolute top-3 right-3 flex size-7 items-center justify-center rounded-full text-ink-muted ${
            highlighted ? 'bg-surface' : 'bg-surface-muted'
          }`}
        >
          <Icon name="arrow-right" size={16} />
        </span>
        <BadgeArt code={code} earned={progress.earned} size={92} />
        <h2 className="mt-1 font-display text-section leading-snug text-ink">
          {group}
        </h2>
        <Stamps
          filled={progress.stamps}
          total={progress.required}
          decorative
          className="mt-2"
        />
      </Link>

      {state === 'waiting' || !nextLesson || nextLesson.id === undefined ? (
        <p className="mt-auto flex h-9.5 items-center font-display text-card-title text-ink-subtle">
          새 레슨 준비 중
        </p>
      ) : (
        <Link
          to={`/child/learn/lessons/${nextLesson.id}`}
          aria-label={`${group} ${nextLesson.title ?? ''}, ${actionText[state]}`}
          className={`relative z-10 mt-auto flex h-9.5 items-center gap-1.5 rounded-sm bg-accent px-4 font-display text-card-title text-ink shadow-raised transition-transform active:translate-y-px ${focusRing}`}
        >
          {state === 'new' ? (
            <span aria-hidden className="size-2 rounded-full bg-danger" />
          ) : null}
          {actionText[state]}
        </Link>
      )}
    </li>
  )
}
