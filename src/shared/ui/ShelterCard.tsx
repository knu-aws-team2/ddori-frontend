import { Icon } from '@/shared/ui/Icon'

type ShelterCardProps = {
  /** 대피소 이름. 예: 하늘초등학교 운동장 */
  name: string
  /** 거리나 주소 같은 보조 설명. 예: 350m, 도보 5분 */
  detail?: string
  /**
   * 보조 설명 모양. 기본(meta)은 작은 회색 글자다.
   * distance 는 걸리는 시간이 잘 보이게 크고 진하게, address 는 한 줄로 줄이고 넘치면 말줄임한다.
   */
  detailVariant?: ShelterCardDetailVariant
  /** 넘기면 누를 수 있는 버튼으로 그려진다 */
  onClick?: () => void
  /** 누를 수 있는 카드에서 고른 카드를 테두리로 강조하고 aria-pressed 로 알려 준다. 넘기지 않으면 aria-pressed 를 달지 않는다 */
  selected?: boolean
  className?: string
}

export type ShelterCardDetailVariant = 'meta' | 'distance' | 'address'

const detailClass: Record<ShelterCardDetailVariant, string> = {
  meta: 'text-meta leading-snug text-ink-muted',
  distance: 'text-label leading-snug font-bold text-ink',
  address: 'truncate text-meta leading-snug text-ink-muted',
}

/**
 * Figma Card/대피소(48:138).
 * 왼쪽에 초록 핀 아이콘 상자, 오른쪽에 대피소 이름과 거리/주소.
 * 폭은 부모 폭 전체(콘텐츠 폭 342px)다.
 */
export function ShelterCard({
  name,
  detail,
  detailVariant = 'meta',
  onClick,
  selected,
  className,
}: ShelterCardProps) {
  const baseClass = [
    'flex w-full items-center gap-3 rounded-card bg-primary-soft p-3.5 text-left',
    onClick
      ? 'cursor-pointer transition-transform active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink'
      : '',
    onClick && selected ? 'ring-2 ring-primary-strong' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  const content = (
    <>
      <span
        aria-hidden
        className="flex size-11.5 shrink-0 items-center justify-center rounded-sm bg-primary text-surface"
      >
        <Icon name="pin" size={24} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-display text-title-sm leading-snug text-ink">
          {name}
        </span>
        {detail ? (
          <span className={`mt-0.5 block ${detailClass[detailVariant]}`}>
            {detail}
          </span>
        ) : null}
      </span>
    </>
  )

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={detail ? `${name}, ${detail}` : name}
        aria-pressed={selected}
        className={baseClass}
      >
        {content}
      </button>
    )
  }

  return <div className={baseClass}>{content}</div>
}
