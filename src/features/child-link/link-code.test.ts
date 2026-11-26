import { describe, expect, it } from 'vitest'
import {
  formatRemaining,
  LINK_CODE_LIFETIME_MS,
  readIssuedLinkCode,
} from '@/features/child-link/link-code'

const RECEIVED_AT = Date.UTC(2026, 10, 25, 1, 0, 0)

describe('readIssuedLinkCode', () => {
  it('앞자리 0 을 지킨 코드와 만료 시각을 읽는다', () => {
    expect(
      readIssuedLinkCode(
        { linkCode: '012345', linkCodeExpiresAt: '2026-11-25T01:09:00Z' },
        RECEIVED_AT,
      ),
    ).toEqual({ code: '012345', deadline: Date.UTC(2026, 10, 25, 1, 9, 0) })
  })

  it('시간대가 없는 만료 시각도 UTC 로 읽는다', () => {
    expect(
      readIssuedLinkCode(
        { linkCode: '123456', linkCodeExpiresAt: '2026-11-25T01:05:00' },
        RECEIVED_AT,
      )?.deadline,
    ).toBe(Date.UTC(2026, 10, 25, 1, 5, 0))
  })

  it('기기 시계가 늦어도 받은 때부터 10분을 넘기지 않는다', () => {
    expect(
      readIssuedLinkCode(
        { linkCode: '123456', linkCodeExpiresAt: '2026-11-25T02:00:00Z' },
        RECEIVED_AT,
      )?.deadline,
    ).toBe(RECEIVED_AT + LINK_CODE_LIFETIME_MS)
  })

  it('만료 시각을 읽지 못하면 받은 때부터 10분으로 본다', () => {
    expect(
      readIssuedLinkCode(
        { linkCode: '123456', linkCodeExpiresAt: 'not-a-date' },
        RECEIVED_AT,
      )?.deadline,
    ).toBe(RECEIVED_AT + LINK_CODE_LIFETIME_MS)
  })

  it.each([
    ['코드 없음', {}],
    ['5자리', { linkCode: '12345' }],
    ['숫자가 아님', { linkCode: '12a456' }],
  ])('%s 이면 null 이다', (_, response) => {
    expect(readIssuedLinkCode(response, RECEIVED_AT)).toBeNull()
  })
})

describe('formatRemaining', () => {
  it.each([
    [LINK_CODE_LIFETIME_MS, '10분 00초'],
    [65_000, '1분 05초'],
    [500, '0분 01초'],
    [-1, '0분 00초'],
  ])('%d 밀리초는 %s 이다', (ms, text) => {
    expect(formatRemaining(ms)).toBe(text)
  })
})
