import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  findHelpLocation,
  LOCATION_GIVE_UP_MS,
  toReplyLocation,
} from '@/features/child-alerts/help-location'

afterEach(() => {
  Reflect.deleteProperty(navigator, 'geolocation')
})

describe('toReplyLocation', () => {
  it('위도, 경도, 정확도를 API 모양으로 바꾼다', () => {
    expect(
      toReplyLocation({ latitude: 35.8858, longitude: 128.5828, accuracy: 25 }),
    ).toEqual({ latitude: 35.8858, longitude: 128.5828, accuracyMeters: 25 })
  })

  it.each([
    ['음수', -5],
    ['숫자가 아니면', NaN],
    ['무한이면', Infinity],
    ['없으면', null],
  ])('정확도가 %s 정확도만 뺀다', (_, accuracy) => {
    expect(
      toReplyLocation({ latitude: 35.8858, longitude: 128.5828, accuracy }),
    ).toEqual({ latitude: 35.8858, longitude: 128.5828 })
  })

  it.each([
    [91, 128],
    [-91, 128],
    [35, 181],
    [35, NaN],
    [Infinity, 128],
  ])('위도 %s, 경도 %s 는 보내지 않는다', (latitude, longitude) => {
    expect(toReplyLocation({ latitude, longitude })).toBeNull()
  })
})

describe('findHelpLocation', () => {
  it('위치 기능이 없으면 null 로 끝난다', async () => {
    await expect(findHelpLocation()).resolves.toBeNull()
  })

  it('브라우저가 답하지 않으면 정해진 시간 뒤 null 로 끝나고 타이머를 남기지 않는다', async () => {
    vi.useFakeTimers()
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: { getCurrentPosition: vi.fn() },
    })
    const found = findHelpLocation()
    await vi.advanceTimersByTimeAsync(LOCATION_GIVE_UP_MS)
    await expect(found).resolves.toBeNull()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('찾으면 타이머를 지우고 위치를 돌려준다', async () => {
    vi.useFakeTimers()
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition: (success: PositionCallback) =>
          success({
            coords: { latitude: 35.8, longitude: 128.5, accuracy: 10 },
          } as GeolocationPosition),
      },
    })
    await expect(findHelpLocation()).resolves.toEqual({
      latitude: 35.8,
      longitude: 128.5,
      accuracyMeters: 10,
    })
    expect(vi.getTimerCount()).toBe(0)
  })
})
