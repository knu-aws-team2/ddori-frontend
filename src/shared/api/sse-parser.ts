// text/event-stream 본문을 이벤트로 나누는 작은 파서. 새 의존성 없이 HTML 표준의 규칙 중 이 앱이 쓰는 것만 따른다.
// - 줄은 LF, CRLF, CR 어느 것으로 끝나도 된다. CR 과 LF 가 청크 경계에 갈라져 와도 줄 하나로 본다.
// - 청크 경계에 걸친 줄은 다음 청크와 이어 붙여 읽는다.
// - ':' 로 시작하는 줄(ping 같은 주석)은 무시한다.
// - event, data 필드만 쓴다. id, retry 와 모르는 필드는 무시한다(backend 는 id 를 보내지 않는다).
// - data 줄이 여러 개면 줄바꿈(\n)으로 이어 붙인다. 빈 줄에서 이벤트 하나가 끝난다.
// - data 가 없는 이벤트는 보내지 않는다. 스트림이 끝날 때 빈 줄로 닫히지 않은 이벤트는 버린다.

export type SseEvent = {
  /** event 필드. 없으면 'message'. */
  event: string
  data: string
}

const DEFAULT_EVENT = 'message'
const BOM = '\uFEFF'

export type SseParser = {
  /** 받은 글을 넣고, 그 사이 끝난 이벤트를 받은 순서대로 돌려준다. */
  push(chunk: string): SseEvent[]
}

export function createSseParser(): SseParser {
  // 아직 줄 끝을 받지 못한 글.
  let pending = ''
  // 앞 청크가 CR 로 끝났으면 다음 청크 맨 앞의 LF 는 같은 줄 끝이다.
  let skipLeadingLf = false
  let started = false
  let eventName = ''
  let dataLines: string[] = []

  function readLine(line: string, out: SseEvent[]) {
    if (line === '') {
      if (dataLines.length > 0) {
        out.push({
          event: eventName || DEFAULT_EVENT,
          data: dataLines.join('\n'),
        })
      }
      eventName = ''
      dataLines = []
      return
    }
    if (line.startsWith(':')) return
    const colon = line.indexOf(':')
    const field = colon === -1 ? line : line.slice(0, colon)
    let value = colon === -1 ? '' : line.slice(colon + 1)
    // 콜론 바로 뒤의 공백 하나는 값에 넣지 않는다.
    if (value.startsWith(' ')) value = value.slice(1)
    if (field === 'event') eventName = value
    else if (field === 'data') dataLines.push(value)
  }

  return {
    push(chunk) {
      const out: SseEvent[] = []
      if (chunk === '') return out
      let text = chunk
      if (!started) {
        started = true
        if (text.startsWith(BOM)) text = text.slice(BOM.length)
      }
      if (skipLeadingLf && text.startsWith('\n')) text = text.slice(1)
      skipLeadingLf = false

      const buffer = pending + text
      let lineStart = 0
      for (let index = 0; index < buffer.length; index += 1) {
        const char = buffer[index]
        if (char !== '\r' && char !== '\n') continue
        readLine(buffer.slice(lineStart, index), out)
        if (char === '\r') {
          if (index + 1 === buffer.length) skipLeadingLf = true
          else if (buffer[index + 1] === '\n') index += 1
        }
        lineStart = index + 1
      }
      pending = buffer.slice(lineStart)
      return out
    },
  }
}
