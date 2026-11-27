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
  /** detail 아래 한 줄로 줄여 보여 주는 설명. 예: 거리를 보여 줄 때의 종류와 주소 */
  subDetail?: string
  /** 넘기면 누를 수 있는 버튼으로 그려진다 */
  onClick?: () => void
  /** 누를 수 있는 카드에서 고른 카드를 테두리로 강조하고 aria-pressed 로 알려 준다. 넘기지 않으면 aria-pressed 를 달지 않는다 */
  selected?: boolean
  /** 색. 아이 화면은 초록(child), 보호자 화면은 분홍(guardian)이다. 기본은 child */
  tone?: ShelterCardTone
  className?: string
}

export type ShelterCardTone = 'child' | 'guardian'

// 보호자 색은 P-06 설정 카드(연분홍 카드, 분홍 아이콘 상자)를 따른다.
const toneClass: Record<ShelterCardTone, { card: string; iconBox: string }> = {
  child: { card: 'bg-primary-soft', iconBox: 'bg-primary text-surface' },
  guardian: {
    card: 'bg-guardian-soft',
    iconBox: 'bg-guardian-muted text-guardian-strong',
  },
}

export type ShelterCardDetailVariant = 'meta' | 'distance' | 'address'

const detailClass: Record<ShelterCardDetailVariant, string> = {
  meta: 'text-meta leading-snug text-ink-muted',
  distance: 'text-label leading-snug font-bold text-ink',
  address: 'truncate text-meta leading-snug text-ink-muted',
}

/**
 * Figma Card/대피소(48:138).
 * 왼쪽에 핀 아이콘 상자(아이는 초록, 보호자는 분홍), 오른쪽에 대피소 이름과 거리/주소.
 * 폭은 부모 폭 전체(콘텐츠 폭 342px)다.
 */
export function ShelterCard({
  name,
  detail,
  detailVariant = 'meta',
  subDetail,
  onClick,
  selected,
  tone = 'child',
  className,
}: ShelterCardProps) {
  const colors = toneClass[tone]
  const baseClass = [
    'flex w-full items-center gap-3 rounded-card p-3.5 text-left',
    colors.card,
    onClick
      ? 'cursor-pointer transition-transform active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink'
      : '',
    // 고른 카드를 알려 주는 표시가 이 테두리뿐이라 3:1 이상이 되게 ink 를 쓴다(primary-strong 은 흰 배경에서 약 2.4:1).
    onClick && selected ? 'ring-2 ring-ink' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  const content = (
    <>
      <span
        aria-hidden
        className={`flex size-11.5 shrink-0 items-center justify-center rounded-sm ${colors.iconBox}`}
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
        {subDetail ? (
          <span className="block truncate text-meta leading-snug text-ink-muted">
            {subDetail}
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
        aria-label={[name, detail, subDetail].filter(Boolean).join(', ')}
        aria-pressed={selected}
        className={baseClass}
      >
        {content}
      </button>
    )
  }

  return <div className={baseClass}>{content}</div>
}
