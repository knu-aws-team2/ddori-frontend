import { useChildBadges, type ChildBadge } from '@/entities/badge/api'
import { badgeImageByCode } from '@/entities/badge/images'
import { childHomeMessages as m } from '@/pages/child/home-messages'
import { isApiError } from '@/shared/api/api-error'
import { useOnlineStatus } from '@/shared/lib/use-online-status'
import { Button } from '@/shared/ui/Button'
import { Icon } from '@/shared/ui/Icon'

const HEADING_ID = 'child-home-badges'

/**
 * K-01 "내 배지" 칸(Figma 37:1224). 받은 개수 / 전체와 배지 그리드.
 * 배지 수는 backend가 주는 대로 보여 준다(지금 5종). Figma는 6칸이지만 준비왕, 길잡이는 backend에 없다.
 * 누르면 갈 곳이 아직 정해지지 않아서 배지는 누를 수 없는 목록으로 둔다.
 */
export function ChildBadges() {
  const badges = useChildBadges()
  const online = useOnlineStatus()

  let count = null
  let body
  if (badges.isPending) {
    body = (
      <p role="status" aria-busy className="py-6 text-center text-ink-muted">
        {m.badgesLoading}
      </p>
    )
  } else if (badges.isError) {
    const offline =
      !online || (isApiError(badges.error) && badges.error.kind === 'network')
    body = (
      <div
        role="alert"
        className="flex flex-col items-center gap-3 rounded-card bg-surface-muted px-4 py-6 text-center"
      >
        <p className="text-body font-medium text-ink">
          {offline ? m.badgesOffline : m.badgesError}
        </p>
        <Button size="S" icon="retry" onClick={() => void badges.refetch()}>
          {m.badgesRetry}
        </Button>
      </div>
    )
  } else if (badges.data.length === 0) {
    body = <p className="py-6 text-center text-ink-muted">{m.badgesEmpty}</p>
  } else {
    const list = badges.data
    const earned = list.filter((badge) => badge.earned === true).length
    count = (
      <p className="text-base leading-[1.2] font-bold text-primary-ink">
        <span aria-hidden>
          {earned} / {list.length}
        </span>
        <span className="sr-only">{m.badgesCount(earned, list.length)}</span>
      </p>
    )
    body = (
      <ul
        aria-labelledby={HEADING_ID}
        className="grid w-full grid-cols-3 gap-3 px-1"
      >
        {list.map((badge) => (
          <BadgeItem key={badge.id ?? badge.code} badge={badge} />
        ))}
      </ul>
    )
  }

  return (
    <section aria-labelledby={HEADING_ID} className="flex flex-col gap-5">
      <div className="flex items-center justify-between px-2 py-3">
        <h2 id={HEADING_ID} className="font-display text-section text-ink">
          {m.badgesHeading}
        </h2>
        {count}
      </div>
      {body}
    </section>
  )
}

/** 배지 하나. 그림 안에 이름이 들어 있어서 이름과 받았는지는 스크린 리더용 글로 읽어 준다. */
function BadgeItem({ badge }: { badge: ChildBadge }) {
  const earned = badge.earned === true
  const image = badge.code ? badgeImageByCode[badge.code] : undefined
  // Figma는 아직 못 받은 배지를 반투명(50%)으로 둔다.
  const faded = earned ? '' : 'opacity-50'

  return (
    <li data-earned={earned} className="flex flex-col items-center gap-1">
      {image ? (
        <img
          src={image}
          alt=""
          className={`aspect-square w-full object-contain ${faded}`}
        />
      ) : (
        // 그림이 없는 배지(새로 추가된 배지)는 학습 탭처럼 점선 원과 배지 아이콘, 이름으로 보여 준다.
        <span
          aria-hidden
          className={`flex aspect-square w-full flex-col items-center justify-center gap-1 ${faded}`}
        >
          <span className="flex size-18 items-center justify-center rounded-full border-3 border-dashed border-border text-ink-muted">
            <Icon name="badge" size={32} />
          </span>
          <span className="text-meta font-bold break-keep text-ink">
            {badge.name}
          </span>
        </span>
      )}
      <span className="sr-only">
        {badge.name}, {earned ? m.badgeEarned : m.badgeNotEarned}
      </span>
    </li>
  )
}
