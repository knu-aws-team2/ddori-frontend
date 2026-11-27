import { badgeImageByCode } from '@/entities/badge/images'
import type { IconName } from '@/shared/ui/Icon'

export type KnownSectionCode = 'EARTHQUAKE' | 'WATER' | 'FIRE' | 'HEAT'

export type SectionMeta = {
  icon: IconName
  /** 레슨 이름표와 인트로 바탕(TRAIN-02). Tailwind 가 찾을 수 있게 클래스 이름을 통째로 적는다 */
  tint: string
  /** 흰 원 위 재난 아이콘 색 */
  ink: string
  /** 섹션 레슨 3개를 마치면 받는 배지(TRAIN-03). 그림이 없으면 null */
  badge: { name: string; image: string | null }
}

export const sectionMeta: Record<KnownSectionCode, SectionMeta> = {
  EARTHQUAKE: {
    icon: 'earthquake',
    tint: 'bg-earthquake-soft',
    ink: 'text-earthquake',
    badge: {
      name: '튼튼 거북이',
      image: badgeImageByCode.EARTHQUAKE_MASTER ?? null,
    },
  },
  WATER: {
    icon: 'heavy-rain',
    tint: 'bg-water-soft',
    ink: 'text-water',
    badge: {
      name: '우산 지킴이',
      image: badgeImageByCode.WATER_MASTER ?? null,
    },
  },
  FIRE: {
    icon: 'fire',
    tint: 'bg-fire-soft',
    ink: 'text-fire',
    badge: {
      name: '불조심 소방관',
      image: badgeImageByCode.FIRE_MASTER ?? null,
    },
  },
  HEAT: {
    icon: 'sun',
    tint: 'bg-heat-soft',
    ink: 'text-heat',
    badge: {
      name: '더위 지킴이',
      image: badgeImageByCode.HEAT_MASTER ?? null,
    },
  },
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
    tint: 'bg-surface-muted',
    ink: 'text-ink-muted',
    badge: { name: fallbackTitle ?? code, image: null },
  }
}

/** 섹션 배지를 받는 레슨 수(backend 기준) */
export const SECTION_BADGE_LESSONS = 3
