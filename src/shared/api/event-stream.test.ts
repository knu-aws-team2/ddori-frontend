import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { server } from '@/mocks/node'
import { sseResponse } from '@/mocks/sse'
import { getAccessToken, setAccessToken } from '@/shared/api/access-token'
import { ApiError } from '@/shared/api/api-error'
import { readEventStream } from '@/shared/api/event-stream'
import type { SseEvent } from '@/shared/api/sse-parser'

const PATH = '/api/guardians/me/events'

function problem(status: number, code: string) {
  return HttpResponse.json({ status, code }, { status })
}

async function read(signal = new AbortController().signal) {
  const events: SseEvent[] = []
  await readEventStream(PATH, { signal, onEvent: (e) => events.push(e) })
  return events
}

async function errorOf(promise: Promise<unknown>): Promise<ApiError> {
  const error = await promise.then(
    () => null,
    (e: unknown) => e,
  )
  expect(error).toBeInstanceOf(ApiError)
  return error as ApiError
}

describe('SSE 요청', () => {
  it('Bearer 토큰과 Accept 를 붙이고, 끝날 때까지 이벤트를 넘긴다', async () => {
    let headers: Headers | null = null
    server.use(
      http.get(PATH, ({ request }) => {
        headers = request.headers
        return sseResponse(request, (sink) => {
          sink.write('event:connected\ndata:{}\n\n:ping\n\nevent:reply-')
          sink.write('changed\r\ndata:{"alertId":3}\r\n\r\n')
          sink.close()
        })
      }),
    )
    setAccessToken('token-1')
    expect(await read()).toEqual([
      { event: 'connected', data: '{}' },
      { event: 'reply-changed', data: '{"alertId":3}' },
    ])
    expect(headers!.get('Authorization')).toBe('Bearer token-1')
    expect(headers!.get('Accept')).toBe('text/event-stream')
  })

  it('401 UNAUTHORIZED 면 요청에 쓴 토큰을 지운다', async () => {
    server.use(http.get(PATH, () => problem(401, 'UNAUTHORIZED')))
    setAccessToken('token-1')
    const error = await errorOf(read())
    expect(error).toMatchObject({ kind: 'problem', status: 401 })
    expect(getAccessToken()).toBeNull()
  })

  it('요청 사이 토큰이 바뀌었으면 401 이어도 새 토큰은 지우지 않는다', async () => {
    server.use(
      http.get(PATH, () => {
        setAccessToken('token-2')
        return problem(401, 'UNAUTHORIZED')
      }),
    )
    setAccessToken('token-1')
    await errorOf(read())
    expect(getAccessToken()).toBe('token-2')
  })

  it('403 FORBIDDEN 은 토큰을 지우지 않는다', async () => {
    server.use(http.get(PATH, () => problem(403, 'FORBIDDEN')))
    setAccessToken('token-1')
    expect((await errorOf(read())).code).toBe('FORBIDDEN')
    expect(getAccessToken()).toBe('token-1')
  })

  it('서버에 닿지 못하면 network 다', async () => {
    server.use(http.get(PATH, () => HttpResponse.error()))
    expect((await errorOf(read())).kind).toBe('network')
  })

  it('스트림이 아닌 성공 응답은 unknown 이다', async () => {
    server.use(http.get(PATH, () => HttpResponse.html('<html></html>')))
    expect((await errorOf(read())).kind).toBe('unknown')
  })

  it('멈추면 AbortError 로 끝나고 그 뒤 이벤트는 넘기지 않는다', async () => {
    let send: (text: string) => void = () => {}
    server.use(
      http.get(PATH, ({ request }) =>
        sseResponse(request, (sink) => {
          sink.send('connected', {})
          send = (text) => sink.write(text)
        }),
      ),
    )
    const controller = new AbortController()
    const events: SseEvent[] = []
    const done = readEventStream(PATH, {
      signal: controller.signal,
      onEvent: (event) => {
        events.push(event)
        if (event.event === 'connected') controller.abort()
      },
    })
    const error = await done.then(
      () => null,
      (e: unknown) => e,
    )
    expect(error).toBeInstanceOf(DOMException)
    expect((error as DOMException).name).toBe('AbortError')
    send('event:late\ndata:1\n\n')
    expect(events).toEqual([{ event: 'connected', data: '{}' }])
  })
})
