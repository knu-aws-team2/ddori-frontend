import { describe, expect, it } from 'vitest'
import type { GuardianAlert } from '@/entities/alert/api'
import { alertRecordsOf } from '@/features/guardian-alerts/records'

// backend 는 없는 값을 null 로 준다. 명세 타입에는 null 이 없어 바꿔 넣는다.
const NULL = null as unknown as undefined

function alert(): GuardianAlert {
  return {
    id: 3,
    disasterType: '지진',
    issuedAt: '2026-11-25T03:10:00Z',
    children: [
      {
        childId: 10,
        childName: '김아이',
        reply: {
          alertId: 3,
          status: 'HELP',
          location: { latitude: 35.8858, longitude: 128.5828 },
          respondedAt: '2026-11-25T03:12:45.123456Z',
        },
        remindCount: 0,
        noResponseSince: NULL,
      },
      {
        childId: 11,
        childName: '이아이',
        reply: NULL,
        remindCount: 2,
        noResponseSince: '2026-11-25T03:20:00.123456789Z',
      },
      { childId: 12, childName: '박아이', reply: NULL, remindCount: 0 },
    ],
  }
}

describe('최근 기록', () => {
  it('알림 수신, 응답, 응답 없음을 최신순으로 만들고 위치는 담지 않는다', () => {
    const records = alertRecordsOf(alert())
    expect(records).toEqual([
      {
        kind: 'no-response',
        at: '2026-11-25T03:20:00.123456789Z',
        childId: 11,
        childName: '이아이',
        remindCount: 2,
      },
      {
        kind: 'reply',
        at: '2026-11-25T03:12:45.123456Z',
        childId: 10,
        childName: '김아이',
        status: 'HELP',
      },
      {
        kind: 'alert-received',
        at: '2026-11-25T03:10:00Z',
        disasterType: '지진',
      },
    ])
    expect(JSON.stringify(records)).not.toContain('latitude')
  })

  it('응답 없음 뒤에 응답했으면 둘 다 남긴다', () => {
    const value = alert()
    value.children![1]!.reply = {
      alertId: 3,
      status: 'SAFE',
      respondedAt: '2026-11-25T03:25:00Z',
    }
    expect(
      alertRecordsOf(value)
        .filter((record) => record.kind !== 'alert-received')
        .map((record) => [record.kind, record.childId]),
    ).toEqual([
      ['reply', 11],
      ['no-response', 11],
      ['reply', 10],
    ])
  })

  it('시각을 소수 자릿수와 상관없이 시각으로 비교한다', () => {
    const value = alert()
    // 문자열로 비교하면 '...45.2Z' 가 '...45.123456Z' 보다 커서 순서가 바뀐다.
    value.children![2]!.reply = {
      alertId: 3,
      status: 'SAFE',
      respondedAt: '2026-11-25T03:12:45.1Z',
    }
    const replies = alertRecordsOf(value).filter(
      (record) => record.kind === 'reply',
    )
    expect(replies.map((record) => record.childId)).toEqual([10, 12])
  })

  it('시각이 같으면 나중에 일어난 일을 위에 둔다', () => {
    const value: GuardianAlert = {
      id: 1,
      issuedAt: '2026-11-25T03:10:00Z',
      children: [
        {
          childId: 10,
          childName: '김아이',
          reply: {
            alertId: 1,
            status: 'SAFE',
            respondedAt: '2026-11-25T03:10:00.000Z',
          },
        },
      ],
    }
    expect(alertRecordsOf(value).map((record) => record.kind)).toEqual([
      'reply',
      'alert-received',
    ])
  })

  it('시각을 읽지 못하는 값과 id 가 없는 아이는 뺀다', () => {
    expect(
      alertRecordsOf({
        id: 1,
        issuedAt: '어제',
        children: [
          { childName: 'id 없음', noResponseSince: '2026-11-25T03:20:00Z' },
          {
            childId: 10,
            childName: '김아이',
            reply: { status: 'SAFE', respondedAt: '2026-11-25T03:30:00Z' },
          },
        ],
      }).map((record) => record.kind),
    ).toEqual(['reply'])
    expect(alertRecordsOf(null)).toEqual([])
  })
})
