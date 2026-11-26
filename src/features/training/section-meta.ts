import { badgeImageByCode } from '@/entities/badge/images'
import type { IconName } from '@/shared/ui/Icon'

export type KnownSectionCode = 'EARTHQUAKE' | 'WATER' | 'FIRE' | 'HEAT'

export type SectionMeta = {
  icon: IconName
  /** 섹션 레슨 3개를 마치면 받는 배지(TRAIN-03). 그림이 없으면 null */
  badge: { name: string; image: string | null }
}

// 더위 지킴이 배지 그림은 Figma에 아직 없어서 배지 아이콘으로 대신한다.
export const sectionMeta: Record<KnownSectionCode, SectionMeta> = {
  EARTHQUAKE: {
    icon: 'earthquake',
    badge: {
      name: '튼튼 거북이',
      image: badgeImageByCode.EARTHQUAKE_MASTER ?? null,
    },
  },
  WATER: {
    icon: 'heavy-rain',
    badge: {
      name: '우산 지킴이',
      image: badgeImageByCode.WATER_MASTER ?? null,
    },
  },
  FIRE: {
    icon: 'fire',
    badge: {
      name: '불조심 소방관',
      image: badgeImageByCode.FIRE_MASTER ?? null,
    },
  },
  HEAT: { icon: 'sun', badge: { name: '더위 지킴이', image: null } },
}

/**
 * 섹션 code에 맞는 아이콘과 배지 정보를 돌려준다.
 * 서버에 새 섹션 code가 추가돼도 화면이 깨지지 않게 기본 배지 아이콘과 섹션 제목으로 내려 준다.
 */
export function getSectionMeta(
  code: string,
  fallbackTitle?: string,
): SectionMeta {
  if (Object.hasOwn(sectionMeta, code)) {
    return sectionMeta[code as KnownSectionCode]
  }
  return {
    icon: 'badge',
    badge: { name: fallbackTitle ?? code, image: null },
  }
}

/** 섹션 배지를 받는 레슨 수(backend 기준) */
export const SECTION_BADGE_LESSONS = 3

export { badgeImageByCode }
