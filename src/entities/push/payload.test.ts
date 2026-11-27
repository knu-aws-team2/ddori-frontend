import { describe, expect, it } from 'vitest'
import { parsePushPayload, safePushUrl } from './payload'

const valid = {
  type: 'alert-received',
  alertId: 12,
  title: '재난 알림이 왔어요',
  body: '눌러서 할 일을 확인해요.',
  url: '/child',
}

describe('parsePushPayload', () => {
  it('올바른 본문은 그대로 돌려준다', () => {
    expect(parsePushPayload(valid)).toEqual(valid)
  })

  it.each([
    ['알 수 없는 type', { ...valid, type: 'unknown' }],
    ['정수가 아닌 alertId', { ...valid, alertId: 1.5 }],
    ['문자열 alertId', { ...valid, alertId: '12' }],
    ['빈 title', { ...valid, title: '' }],
    ['문자열이 아닌 body', { ...valid, body: 3 }],
    ['문자열', 'x'],
    ['null', null],
  ])('%s 이면 null', (_name, data) => {
    expect(parsePushPayload(data)).toBeNull()
  })

  it('허용 밖 url 은 / 로 바꾼다', () => {
    expect(
      parsePushPayload({ ...valid, url: 'https://evil.example' })?.url,
    ).toBe('/')
  })
})

describe('parsePushPayload childId', () => {
  it('정수 childId 는 결과에 넣는다', () => {
    expect(parsePushPayload({ ...valid, childId: 7 })?.childId).toBe(7)
  })

  it('childId 가 없으면 키 자체가 없다', () => {
    expect(parsePushPayload(valid)).not.toHaveProperty('childId')
  })

  it.each([
    ['소수', 7.5],
    ['문자열', '7'],
    ['null', null],
  ])('%s childId 는 키 없이 본문만 통과시킨다', (_name, childId) => {
    const result = parsePushPayload({ ...valid, childId })
    expect(result).toEqual(valid)
    expect(result).not.toHaveProperty('childId')
  })
})

describe('safePushUrl', () => {
  it.each([
    ['https://evil.example/child', '/'],
    ['/admin', '/'],
    ['/childish', '/'],
    [42, '/'],
    ['/child', '/child'],
    ['/child/alerts/1', '/child/alerts/1'],
    ['/guardian?x=1', '/guardian?x=1'],
  ])('%s -> %s', (url, expected) => {
    expect(safePushUrl(url)).toBe(expected)
  })
})
