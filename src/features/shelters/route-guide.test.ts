import { describe, expect, it } from 'vitest'
import {
  compassDirection,
  formatRouteDetail,
  formatRouteGuide,
  formatStraightGuide,
} from '@/features/shelters/route-guide'

const ORIGIN = { latitude: 35.9, longitude: 128.6 }
const STEP = 0.01

describe('compassDirection', () => {
  it.each([
    ['북', STEP, 0],
    ['북동', STEP, STEP],
    ['동', 0, STEP],
    ['남동', -STEP, STEP],
    ['남', -STEP, 0],
    ['남서', -STEP, -STEP],
    ['서', 0, -STEP],
    ['북서', STEP, -STEP],
  ])('%s 쪽을 8방향으로 알려 준다', (label, dLat, dLng) => {
    expect(
      compassDirection(ORIGIN, {
        latitude: ORIGIN.latitude + dLat,
        longitude: ORIGIN.longitude + dLng,
      }),
    ).toBe(label)
  })
})

describe('가는 길 글', () => {
  it('경로가 있으면 걸어서 몇 분, 몇 m 다', () => {
    expect(
      formatRouteGuide({
        coordinates: [],
        distanceMeters: 482.4,
        durationSeconds: 400,
      }),
    ).toBe('걸어서 7분, 482m')
    expect(
      formatRouteGuide({
        coordinates: [],
        distanceMeters: 5,
        durationSeconds: 4,
      }),
    ).toBe('걸어서 1분, 5m')
  })

  it('직선 대체는 방향과 10m 단위 거리, 분당 67m 로 어림한 시간이다', () => {
    expect(formatStraightGuide(347, '북동')).toBe(
      '북동쪽으로 약 350m, 걸어서 약 5분',
    )
    expect(formatStraightGuide(20, '남')).toBe('남쪽으로 약 20m, 걸어서 약 1분')
  })

  it('1000m 가 넘으면 km 로 쓰고, 카드 글도 같은 숫자를 쓴다', () => {
    const route = {
      coordinates: [],
      distanceMeters: 1526,
      durationSeconds: 1200,
    }
    expect(formatRouteGuide(route)).toBe('걸어서 20분, 1.5km')
    expect(formatRouteDetail(route)).toBe('1.5km, 도보 20분')
    expect(formatStraightGuide(1234, '북')).toBe(
      '북쪽으로 약 1.2km, 걸어서 약 18분',
    )
  })
})
