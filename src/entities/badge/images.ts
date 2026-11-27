import fireSafety from '@/shared/assets/badges/fire-safety.png'
import heatGuard from '@/shared/assets/badges/heat-guard.png'
import readySprout from '@/shared/assets/badges/ready-sprout.png'
import strongTurtle from '@/shared/assets/badges/strong-turtle.png'
import umbrellaGuard from '@/shared/assets/badges/umbrella-guard.png'

/**
 * backend 배지 code 에 맞는 Figma 배지 그림.
 * 나중에 추가된 배지처럼 그림이 없는 code 는 undefined 다.
 */
export const badgeImageByCode: Record<string, string | undefined> = {
  FIRST_TRAINING: readySprout,
  EARTHQUAKE_MASTER: strongTurtle,
  WATER_MASTER: umbrellaGuard,
  FIRE_MASTER: fireSafety,
  HEAT_MASTER: heatGuard,
}
