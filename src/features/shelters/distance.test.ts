import { describe, expect, it } from 'vitest'
import type { Shelter } from '@/entities/shelter/api'
import {
  distanceMeters,
  formatDistanceWalk,
  formatShelterDetail,
  shelterPinPosition,
  sortSheltersByDistance,
  walkingMinutes,
} from '@/features/shelters/distance'

const shelters: Shelter[] = [
  {
    id: 1,
    name: '먼 대피소',
    address: '대구광역시 북구 멀리로 1',
    latitude: 35.91,
    longitude: 128.62,
    type: '공원',
  },
  {
    id: 2,
    name: '가까운 대피소',
    address: '대구광역시 북구 가까이로 2',
    latitude: 35.895,
    longitude: 128.607,
    type: '운동장',
  },
  {
    id: 3,
    name: '중간 대피소',
    address: '대구광역시 북구 중간로 3',
    latitude: 35.9,
    longitude: 128.61,
    type: '운동장',
  },
]

describe('대피소 거리 계산과 정렬', () => {
  it('같은 좌표면 0m, 약 350m 떨어진 좌표는 350m 안팎으로 계산한다', () => {
    const origin = { latitude: 35.8944, longitude: 128.6069 }
    expect(distanceMeters(origin, origin)).toBe(0)

    // 위도 0.00315도 차이는 약 350m다.
    const near = distanceMeters(origin, {
      latitude: origin.latitude + 0.00315,
      longitude: origin.longitude,
    })
    expect(near).toBeGreaterThanOrEqual(330)
    expect(near).toBeLessThanOrEqual(370)
  })

  it('거리와 도보 시간을 중간점 없이 쉼표로 포맷한다', () => {
    expect(walkingMinutes(10)).toBe(1)
    expect(formatDistanceWalk(350)).toBe('350m, 도보 5분')
    expect(formatDistanceWalk(620)).toBe('620m, 도보 9분')
    expect(formatDistanceWalk(1100)).toBe('1.1km, 도보 16분')
    expect(formatDistanceWalk(350)).not.toContain('·')
  })

  it('내 위치가 없으면 서버 순서를 유지하고 유형과 주소를 보여 준다', () => {
    const sorted = sortSheltersByDistance(shelters, null)
    expect(sorted.map((item) => item.shelter.name)).toEqual([
      '먼 대피소',
      '가까운 대피소',
      '중간 대피소',
    ])
    expect(sorted[0].distanceMeters).toBeNull()
    expect(formatShelterDetail(shelters[1], null)).toBe(
      '운동장, 대구광역시 북구 가까이로 2',
    )
  })

  it('내 위치가 있으면 가까운 순으로 정렬하고 거리와 도보 시간을 보여 준다', () => {
    const origin = { latitude: 35.8944, longitude: 128.6069 }
    const sorted = sortSheltersByDistance(shelters, origin)
    expect(sorted.map((item) => item.shelter.name)).toEqual([
      '가까운 대피소',
      '중간 대피소',
      '먼 대피소',
    ])
    expect(sorted[0].distanceMeters).toBeLessThan(sorted[1].distanceMeters!)
    expect(sorted[1].distanceMeters).toBeLessThan(sorted[2].distanceMeters!)
    expect(
      formatShelterDetail(sorted[0].shelter, sorted[0].distanceMeters),
    ).toMatch(/^\d+m, 도보 \d+분$/)
  })

  it('선택한 대피소 좌표에 따라 지도 핀 위치가 달라지고 경계(18~82%) 안에 머문다', () => {
    expect(shelterPinPosition([shelters[0]], shelters[0])).toEqual({
      x: 50,
      y: 50,
    })

    const southWest = shelterPinPosition(shelters, shelters[1])
    const northEast = shelterPinPosition(shelters, shelters[0])

    expect(southWest).toEqual({ x: 18, y: 82 })
    expect(northEast).toEqual({ x: 82, y: 18 })
  })
})
