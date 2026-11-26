import { sectionMeta } from '@/features/training/section-meta'
import type { SectionCode } from '@/features/training/types'
import { Icon } from '@/shared/ui/Icon'

type BadgeArtProps = {
  code: SectionCode
  earned: boolean
  /** 그림 한 변(px). 92(학습 탭 카드), 64(재난 상세) */
  size: 92 | 64
}

/** 섹션 배지 그림. 받기 전에는 흐린 회색이고, 그림이 없는 배지(더위)는 점선 원 + 재난 아이콘이다. */
export function BadgeArt({ code, earned, size }: BadgeArtProps) {
  const meta = sectionMeta[code]
  const box = size === 92 ? 'size-23' : 'size-16'

  if (!meta.badge.image) {
    return (
      <span
        aria-hidden
        className={`flex ${size === 92 ? 'size-20' : 'size-14'} shrink-0 items-center justify-center rounded-full border-3 border-dashed ${
          earned
            ? 'border-accent bg-accent-soft text-ink'
            : 'border-border text-ink-subtle'
        }`}
      >
        <Icon name={meta.icon} size={size === 92 ? 40 : 28} />
      </span>
    )
  }

  return (
    <img
      src={meta.badge.image}
      alt=""
      className={`${box} shrink-0 object-contain ${earned ? '' : 'opacity-40 grayscale'}`}
    />
  )
}
