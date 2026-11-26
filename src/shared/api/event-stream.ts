import { ApiError, toApiError } from '@/shared/api/api-error'
import { attachAccessToken, forgetRejectedToken } from '@/shared/api/client'
import { createSseParser, type SseEvent } from '@/shared/api/sse-parser'

// SSE(text/event-stream) 요청. EventSource 는 Authorization 헤더를 붙일 수 없어 fetch 로 본문 스트림을 읽는다.
// 토큰 첨부와 401 처리는 API 클라이언트(client.ts)의 규칙을 그대로 쓴다. 토큰은 URL 에 넣지 않는다.

const EVENT_STREAM_TYPE = 'text/event-stream'

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError'
}

async function readJsonBody(response: Response): Promise<unknown> {
  try {
    return await response.json()
  } catch {
    return null
  }
}

/**
 * 같은 출처의 path 로 스트림을 열고, 이벤트를 받을 때마다 onEvent 를 부른다.
 * - 서버가 스트림을 끝내면 resolve 한다.
 * - 스트림이 열리기 전의 오류 응답(401, 403 등)은 ApiError(kind problem 또는 unknown)로 reject 한다.
 *   401 UNAUTHORIZED 면 요청에 쓴 토큰을 지운다(지금 토큰과 같을 때만).
 * - 서버에 닿지 못했거나 읽는 중에 끊기면 ApiError(kind network)로 reject 한다.
 * - signal 로 멈추면 AbortError 를 그대로 던진다.
 */
export async function readEventStream(
  path: string,
  {
    signal,
    onEvent,
  }: { signal: AbortSignal; onEvent: (event: SseEvent) => void },
): Promise<void> {
  const headers = new Headers({ Accept: EVENT_STREAM_TYPE })
  const usedToken = attachAccessToken(headers)

  let response: Response
  try {
    response = await globalThis.fetch(new URL(path, window.location.origin), {
      headers,
      signal,
      cache: 'no-store',
    })
  } catch (error) {
    if (signal.aborted || isAbortError(error)) throw error
    throw new ApiError({ kind: 'network' })
  }

  if (!response.ok) {
    const error = toApiError(response.status, await readJsonBody(response))
    forgetRejectedToken(usedToken, response.status, error.code)
    throw error
  }
  const contentType = response.headers.get('Content-Type') ?? ''
  if (!response.body || !contentType.includes(EVENT_STREAM_TYPE)) {
    await response.body?.cancel().catch(() => undefined)
    throw new ApiError({ kind: 'unknown', status: response.status })
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  const parser = createSseParser()
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      for (const event of parser.push(
        decoder.decode(value, { stream: true }),
      )) {
        // 멈춘 뒤에 남은 이벤트는 넘기지 않는다.
        if (signal.aborted) break
        onEvent(event)
      }
      if (signal.aborted) throw new DOMException('Aborted', 'AbortError')
    }
  } catch (error) {
    if (signal.aborted || isAbortError(error)) throw error
    throw new ApiError({ kind: 'network' })
  } finally {
    // 끝났거나 멈췄으면 연결을 닫는다. 이미 닫혔으면 아무 일도 없다.
    void reader.cancel().catch(() => undefined)
  }
}
