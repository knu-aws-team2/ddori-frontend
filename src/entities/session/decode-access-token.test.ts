import { describe, expect, it } from 'vitest'
import { decodeAccessToken } from '@/entities/session/decode-access-token'

const NOW = Date.UTC(2026, 10, 24) // 밀리초
const LATER = NOW / 1000 + 3600 // 초

function base64Url(text: string): string {
  const bytes = new TextEncoder().encode(text)
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
}

function token(payload: unknown): string {
  return `${base64Url('{"alg":"HS256"}')}.${base64Url(JSON.stringify(payload))}.sig`
}

describe('decodeAccessToken', () => {
  it.each(['GUARDIAN', 'CHILD', 'ADMIN'] as const)(
    '%s 역할과 만료 시각을 읽는다',
    (role) => {
      expect(
        decodeAccessToken(token({ sub: '1', role, exp: LATER }), NOW),
      ).toEqual({ role, expiresAt: LATER * 1000 })
    },
  )

  it('base64url 의 - 와 _ 를 풀고 UTF-8 글자를 읽는다', () => {
    // "??>" 같은 값은 base64 로 바꾸면 + 와 / 가 나와 base64url 에서는 - 와 _ 가 된다.
    const raw = token({
      sub: '1',
      role: 'GUARDIAN',
      exp: LATER,
      note: '도담??>~',
    })
    expect(raw.split('.')[1]).toMatch(/[-_]/)
    expect(decodeAccessToken(raw, NOW)?.role).toBe('GUARDIAN')
  })

  it.each([
    ['없는 토큰', null],
    ['빈 문자열', ''],
    ['점이 모자란 토큰', 'a.b'],
    ['base64url 이 아닌 payload', 'a.@@@.c'],
    ['JSON 이 아닌 payload', `a.${base64Url('not json')}.c`],
    ['객체가 아닌 payload', `a.${base64Url('"GUARDIAN"')}.c`],
    ['UTF-8 이 아닌 payload', `a.${btoa('\xff\xfe').replace(/=+$/, '')}.c`],
    ['모르는 역할', token({ role: 'UNKNOWN', exp: LATER })],
    ['역할 없음', token({ exp: LATER })],
    ['exp 없음', token({ role: 'GUARDIAN' })],
    ['exp 가 숫자가 아님', token({ role: 'GUARDIAN', exp: String(LATER) })],
    ['만료됨', token({ role: 'GUARDIAN', exp: NOW / 1000 })],
  ])('%s 이면 null 이다', (_, value) => {
    expect(decodeAccessToken(value, NOW)).toBeNull()
  })
})
