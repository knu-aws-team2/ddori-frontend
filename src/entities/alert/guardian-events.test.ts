import { describe, expect, it } from 'vitest'
import { readGuardianStreamEvent } from '@/entities/alert/guardian-events'
import { createSseParser } from '@/shared/api/sse-parser'

const replyChanged = {
  alertId: 3,
  childId: 10,
  status: 'HELP',
  location: { latitude: 35.8858, longitude: 128.5828, accuracyMeters: 25 },
  respondedAt: '2026-11-25T03:12:45.123456Z',
  statusChanged: true,
}

const read = (event: string, data: unknown) =>
  readGuardianStreamEvent({ event, data: JSON.stringify(data) })

describe('보호자 스트림 이벤트 읽기', () => {
  it('connected, reply-changed, no-response 를 읽는다', () => {
    expect(read('connected', {})).toEqual({ type: 'connected' })
    expect(read('reply-changed', replyChanged)).toEqual({
      type: 'reply-changed',
      data: replyChanged,
    })
    expect(
      read('no-response', {
        alertId: 3,
        childId: 11,
        remindCount: 1,
        maxRemindCount: 2,
        remindedAt: '2026-11-25T03:20:00.123456Z',
        last: false,
      }),
    ).toEqual({
      type: 'no-response',
      data: {
        alertId: 3,
        childId: 11,
        remindCount: 1,
        maxRemindCount: 2,
        remindedAt: '2026-11-25T03:20:00.123456Z',
        last: false,
      },
    })
  })

  it('SAFE 는 위치를 버린다', () => {
    expect(
      read('reply-changed', { ...replyChanged, status: 'SAFE' }),
    ).toMatchObject({ data: { status: 'SAFE', location: null } })
  })

  it('모양이 맞지 않거나 모르는 이벤트는 무시한다', () => {
    expect(readGuardianStreamEvent({ event: 'reply-changed', data: '{' })).toBe(
      null,
    )
    expect(read('reply-changed', { ...replyChanged, status: 'MAYBE' })).toBe(
      null,
    )
    expect(
      read('reply-changed', { ...replyChanged, respondedAt: '어제' }),
    ).toBe(null)
    expect(
      read('reply-changed', {
        ...replyChanged,
        location: { latitude: 200, longitude: 0 },
      }),
    ).toBe(null)
    expect(read('no-response', { alertId: 3, childId: 11 })).toBe(null)
    expect(read('message', {})).toBe(null)
  })

  // 로컬 backend 에서 curl -N 으로 받은 본문 그대로(위치 값만 바꿈). 콜론 뒤 공백이 없고, 줄은 LF 이며, 시각의 소수 자릿수가 9자리일 때도 있다.
  it('실제 backend 본문을 파서로 나눠 읽는다', () => {
    const body =
      'event:connected\ndata:{}\n\n' +
      'event:reply-changed\ndata:{"alertId":4,"childId":7,"status":"SAFE","location":null,"respondedAt":"2026-11-26T03:56:48.929545Z","statusChanged":true}\n\n' +
      'event:reply-changed\ndata:{"alertId":4,"childId":7,"status":"HELP","location":{"latitude":35.8858,"longitude":128.5828,"accuracyMeters":30.0},"respondedAt":"2026-11-26T03:56:49.785656Z","statusChanged":true}\n\n' +
      ':ping\n\n' +
      'event:reply-changed\ndata:{"alertId":4,"childId":7,"status":"HELP","location":{"latitude":35.8862,"longitude":128.5835,"accuracyMeters":10.0},"respondedAt":"2026-11-26T03:56:50.621637Z","statusChanged":false}\n\n' +
      'event:no-response\ndata:{"alertId":5,"childId":7,"remindCount":1,"maxRemindCount":2,"remindedAt":"2026-11-26T03:57:51.535311600Z","last":false}\n\n'

    const events = createSseParser().push(body).map(readGuardianStreamEvent)

    expect(events.map((event) => event?.type)).toEqual([
      'connected',
      'reply-changed',
      'reply-changed',
      'reply-changed',
      'no-response',
    ])
    expect(
      events.map((event) =>
        event?.type === 'reply-changed' ? event.data.statusChanged : null,
      ),
    ).toEqual([null, true, true, false, null])
    expect(events[3]).toMatchObject({
      data: {
        status: 'HELP',
        location: {
          latitude: 35.8862,
          longitude: 128.5835,
          accuracyMeters: 10,
        },
      },
    })
    expect(events[4]).toMatchObject({
      data: { remindedAt: '2026-11-26T03:57:51.535311600Z', last: false },
    })
  })
})
