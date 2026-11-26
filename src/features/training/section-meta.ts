import type { SectionCode } from '@/features/training/types'
import type { IconName } from '@/shared/ui/Icon'
import fireSafety from '@/shared/assets/badges/fire-safety.png'
import strongTurtle from '@/shared/assets/badges/strong-turtle.png'
import umbrellaGuard from '@/shared/assets/badges/umbrella-guard.png'
import readySprout from '@/shared/assets/badges/ready-sprout.png'

type SectionMeta = {
  icon: IconName
  /** 섹션 레슨 3개를 마치면 받는 배지(TRAIN-03). 그림이 없으면 null */
  badge: { name: string; image: string | null }
}

// 더위 지킴이 배지 그림은 Figma에 아직 없어서 배지 아이콘으로 대신한다.
export const sectionMeta: Record<SectionCode, SectionMeta> = {
  EARTHQUAKE: {
    icon: 'earthquake',
    badge: { name: '튼튼 거북이', image: strongTurtle },
  },
  WATER: {
    icon: 'heavy-rain',
    badge: { name: '우산 지킴이', image: umbrellaGuard },
  },
  FIRE: { icon: 'fire', badge: { name: '불조심 소방관', image: fireSafety } },
  HEAT: { icon: 'sun', badge: { name: '더위 지킴이', image: null } },
}

/** 섹션 배지를 받는 레슨 수(backend 기준) */
export const SECTION_BADGE_LESSONS = 3

/** 완료 API의 newBadge.code에 맞는 그림 */
export const badgeImageByCode: Record<string, string | undefined> = {
  FIRST_TRAINING: readySprout,
  EARTHQUAKE_MASTER: strongTurtle,
  WATER_MASTER: umbrellaGuard,
  FIRE_MASTER: fireSafety,
}
