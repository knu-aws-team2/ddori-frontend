import { describe, expect, it } from 'vitest'
import { createSseParser, type SseEvent } from '@/shared/api/sse-parser'

/** 청크를 차례로 넣고 나온 이벤트를 모두 모은다. */
function parse(...chunks: string[]): SseEvent[] {
  const parser = createSseParser()
  return chunks.flatMap((chunk) => parser.push(chunk))
}

/** 글을 한 글자씩 넣는다. 어느 경계에서 잘려도 결과가 같아야 한다. */
function parseByChar(text: string): SseEvent[] {
  return parse(...Array.from(text))
}

describe('SSE 파서', () => {
  it('event 와 data 를 읽고 빈 줄에서 이벤트를 끝낸다', () => {
    expect(
      parse(
        'event:connected\ndata:{}\n\nevent:reply-changed\ndata:{"a":1}\n\n',
      ),
    ).toEqual([
      { event: 'connected', data: '{}' },
      { event: 'reply-changed', data: '{"a":1}' },
    ])
  })

  it('빈 줄을 받기 전에는 이벤트를 내지 않는다', () => {
    const parser = createSseParser()
    expect(parser.push('event:connected\ndata:{}\n')).toEqual([])
    expect(parser.push('\n')).toEqual([{ event: 'connected', data: '{}' }])
  })

  it('CRLF 와 CR 줄 끝도 읽는다', () => {
    const expected = [
      { event: 'a', data: '1' },
      { event: 'b', data: '2' },
    ]
    expect(parse('event:a\r\ndata:1\r\n\r\nevent:b\r\ndata:2\r\n\r\n')).toEqual(
      expected,
    )
    expect(parse('event:a\rdata:1\r\revent:b\rdata:2\r\r')).toEqual(expected)
  })

  it('청크 경계에 걸친 줄을 이어 읽는다', () => {
    expect(
      parse('eve', 'nt:reply-', 'changed\nda', 'ta:{"x"', ':1}\n', '\n'),
    ).toEqual([{ event: 'reply-changed', data: '{"x":1}' }])
  })

  it('CR 과 LF 가 다른 청크로 와도 줄 끝 하나로 본다', () => {
    // CR 뒤의 LF 를 빈 줄로 읽으면 이벤트가 data 줄 전에 끝나 버린다.
    expect(parse('event:a\r', '\ndata:1\r', '\n\r', '\n')).toEqual([
      { event: 'a', data: '1' },
    ])
  })

  it('한 글자씩 받아도 같은 결과다', () => {
    const text =
      'event:connected\r\ndata:{}\r\n\r\n:ping\r\n\r\nevent:no-response\r\ndata:{"n":1}\r\n\r\n'
    expect(parseByChar(text)).toEqual(parse(text))
    expect(parseByChar(text)).toEqual([
      { event: 'connected', data: '{}' },
      { event: 'no-response', data: '{"n":1}' },
    ])
  })

  it('여러 data 줄은 줄바꿈으로 이어 붙인다', () => {
    expect(parse('data:첫 줄\ndata:둘째 줄\ndata\n\n')).toEqual([
      { event: 'message', data: '첫 줄\n둘째 줄\n' },
    ])
  })

  it("':' 로 시작하는 줄(ping)은 무시한다", () => {
    expect(
      parse(':ping\n\n: 아무 말\nevent:a\n:중간 주석\ndata:1\n\n'),
    ).toEqual([{ event: 'a', data: '1' }])
  })

  it('콜론 뒤 공백 하나만 뺀다', () => {
    expect(parse('event: a\ndata:  두 칸\n\n')).toEqual([
      { event: 'a', data: ' 두 칸' },
    ])
  })

  it('data 가 없는 이벤트는 내지 않고, event 는 이벤트마다 처음부터다', () => {
    expect(parse('event:a\n\ndata:1\n\n')).toEqual([
      { event: 'message', data: '1' },
    ])
  })

  it('id, retry 와 모르는 필드는 무시한다', () => {
    expect(parse('id:7\nretry:1000\nfoo:bar\nevent:a\ndata:1\n\n')).toEqual([
      { event: 'a', data: '1' },
    ])
  })

  it('맨 앞의 BOM 은 뺀다', () => {
    expect(parse('\uFEFFevent:a\ndata:1\n\n')).toEqual([
      { event: 'a', data: '1' },
    ])
  })

  it('빈 줄로 닫히지 않은 마지막 이벤트는 내지 않는다', () => {
    expect(parse('event:a\ndata:1\n\nevent:b\ndata:2')).toEqual([
      { event: 'a', data: '1' },
    ])
  })
})
