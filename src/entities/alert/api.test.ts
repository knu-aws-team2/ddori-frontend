import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import {
  alertKeys,
  childAlertVoiceQuery,
  fetchChildAlertVoice,
} from '@/entities/alert/api'
import { server } from '@/mocks/node'
import { childToken } from '@/mocks/token'
import { setAccessToken } from '@/shared/api/access-token'
import { ApiError, ErrorCode } from '@/shared/api/api-error'

async function errorOf(promise: Promise<unknown>): Promise<ApiError> {
  const error = await promise.then(
    () => null,
    (e: unknown) => e,
  )
  expect(error).toBeInstanceOf(ApiError)
  return error as ApiError
}

const VOICE_PATH = '/api/children/me/alerts/:alertId/voice'

describe('알림 음성 API (ALERT-02)', () => {
  it('음성 queryKey 에 알림 id 와 문장이 들어간다', () => {
    expect(alertKeys.childVoice(3, '비가 와요')).toEqual([
      'alert',
      'child-voice',
      3,
      '비가 와요',
    ])
  })

  it('200 이면 audio/mpeg Blob 을 돌려주고 아이 토큰을 붙인다', async () => {
    const token = childToken(10)
    setAccessToken(token)
    let authorization: string | null = null
    server.use(
      http.get(VOICE_PATH, ({ request }) => {
        authorization = request.headers.get('Authorization')
        return new HttpResponse(new Uint8Array([0xff, 0xfb, 0x90, 0xc4]), {
          headers: { 'Content-Type': 'audio/mpeg' },
        })
      }),
    )

    const blob = await fetchChildAlertVoice(3)

    expect(blob).toBeInstanceOf(Blob)
    expect(blob.type).toBe('audio/mpeg')
    expect(authorization).toBe(`Bearer ${token}`)
  })

  it('기본 핸들러는 503 VOICE_UNAVAILABLE 이다', async () => {
    setAccessToken(childToken(10))

    const error = await errorOf(fetchChildAlertVoice(3))

    expect(error).toMatchObject({
      kind: 'problem',
      status: 503,
      code: ErrorCode.VOICE_UNAVAILABLE,
    })
  })

  it('502 problem 이면 VOICE_SYNTHESIS_FAILED 다', async () => {
    setAccessToken(childToken(10))
    server.use(
      http.get(VOICE_PATH, () =>
        HttpResponse.json(
          { status: 502, code: 'VOICE_SYNTHESIS_FAILED' },
          { status: 502 },
        ),
      ),
    )

    const error = await errorOf(fetchChildAlertVoice(3))

    expect(error).toMatchObject({
      kind: 'problem',
      status: 502,
      code: ErrorCode.VOICE_SYNTHESIS_FAILED,
    })
  })

  it('서버에 닿지 못하면 kind 가 network 다', async () => {
    setAccessToken(childToken(10))
    server.use(http.get(VOICE_PATH, () => HttpResponse.error()))

    const error = await errorOf(fetchChildAlertVoice(3))

    expect(error.kind).toBe('network')
  })

  it('음성 쿼리는 다시 부르지 않고 오프라인이어도 바로 실패한다', () => {
    expect(childAlertVoiceQuery(3, '비가 와요')).toMatchObject({
      retry: false,
      staleTime: Infinity,
      networkMode: 'always',
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
    })
  })
})
