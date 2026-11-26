import { HttpResponse } from 'msw'

// MSW 에서 SSE(text/event-stream) 응답을 흉내 낸다. ReadableStream 에 backend 와 같은 모양(event:, data:, 빈 줄)으로 쓴다.

export type SseSink = {
  /** 이벤트 하나를 보낸다. data 는 JSON 으로 쓴다. */
  send(event: string, data: unknown): void
  /** 그대로 쓴다. 청크 경계나 주석(':ping')을 시험할 때 쓴다. */
  write(text: string): void
  /** 서버가 스트림을 끝낸다. */
  close(): void
}

/**
 * run 은 스트림이 열리면 한 번 불린다. 돌려준 함수는 스트림이 닫히거나(서버, 클라이언트) 요청이 끊기면 한 번 불린다.
 * 타이머를 쓰면 그 함수에서 지운다.
 */
export function sseResponse(
  request: Request,
  run: (sink: SseSink) => (() => void) | void,
): HttpResponse<ReadableStream<Uint8Array>> {
  const encoder = new TextEncoder()
  let closed = false
  let cleanup: (() => void) | void
  const finish = () => {
    if (closed) return false
    closed = true
    cleanup?.()
    return true
  }

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const sink: SseSink = {
        send(event, data) {
          sink.write(`event:${event}\ndata:${JSON.stringify(data)}\n\n`)
        },
        write(text) {
          if (closed) return
          controller.enqueue(encoder.encode(text))
        },
        close() {
          if (finish()) controller.close()
        },
      }
      request.signal.addEventListener('abort', () => {
        if (!finish()) return
        try {
          controller.close()
        } catch {
          // 이미 닫혔으면 넘어간다.
        }
      })
      cleanup = run(sink)
    },
    cancel() {
      finish()
    },
  })

  return new HttpResponse(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
    },
  })
}
