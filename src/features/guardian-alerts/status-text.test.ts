import { describe, expect, it } from 'vitest'
import type {
  ChildState,
  ChildStatus,
} from '@/features/guardian-alerts/child-state'
import { guardianAlertMessages } from '@/features/guardian-alerts/messages'
import {
  announcementText,
  cardText,
  childStateLabel,
  connectionNotice,
  helpLocationText,
  recordText,
} from '@/features/guardian-alerts/status-text'

const status = (childName: string, state: ChildState): ChildStatus => ({
  childId: childName.length,
  childName,
  state,
})
const SAFE: ChildState = { kind: 'safe', respondedAt: null }
const HELP: ChildState = { kind: 'help', location: null, respondedAt: null }
const WAITING: ChildState = { kind: 'waiting' }

// 2026-11-25 15:00(한국 시각).
const NOW = Date.parse('2026-11-25T06:00:00Z')

describe('보호자 상태 글', () => {
  it('카드 제목과 설명을 상태마다 고른다', () => {
    expect(cardText('idle', []).title).toBe('아이에게 온 재난문자가 없어요')
    expect(
      cardText('emergency', [status('김아이', SAFE), status('이아이', HELP)]),
    ).toEqual({
      title: '이아이 도와줘요!',
      body: '도와줘요 응답이 왔어요. 아래에서 위치를 확인해 주세요.',
    })
    expect(
      cardText('safe', [status('김아이', SAFE), status('이아이', SAFE)]).title,
    ).toBe('김아이, 이아이 안전해요!')
    expect(
      cardText('safe', [
        status('가', SAFE),
        status('나나', SAFE),
        status('다다다', SAFE),
      ]).title,
    ).toBe('모두 안전해요!')
    expect(cardText('waiting', [status('김아이', WAITING)])).toEqual({
      title: '재난문자를 받았어요',
      body: '응답 기다리는 중',
    })
    expect(
      cardText('waiting', [
        status('김아이', SAFE),
        status('이아이', { kind: 'no-response', remindCount: 1 }),
      ]).body,
    ).toBe('응답을 기다리는 아이가 1명 있어요.')
  })

  it('아이 상태 글은 재알림 횟수를 함께 쓴다', () => {
    expect(childStateLabel({ kind: 'no-response', remindCount: 2 })).toBe(
      '응답 없음, 재알림 2번',
    )
    expect(childStateLabel({ kind: 'no-response', remindCount: 0 })).toBe(
      '응답 없음',
    )
  })

  it('최근 기록 한 줄과 한국 시각', () => {
    expect(
      recordText(
        {
          kind: 'alert-received',
          at: '2026-11-25T03:10:00Z',
          disasterType: '지진',
        },
        NOW,
      ),
    ).toEqual({
      text: '지진 재난문자를 아이가 받았어요',
      time: '오늘 오후 12시 10분',
    })
    expect(
      recordText(
        {
          kind: 'no-response',
          at: '2026-11-25T03:20:00.123456789Z',
          childId: 11,
          childName: '이아이',
          remindCount: 1,
        },
        NOW,
      ).text,
    ).toBe('이아이에게서 아직 응답이 없어요. 재알림 1번째예요.')
    expect(
      recordText(
        {
          kind: 'reply',
          at: '2026-11-25T03:12:45Z',
          childId: 10,
          childName: '김아이',
          status: 'HELP',
        },
        NOW,
      ).text,
    ).toBe('김아이에게서 도와줘요 응답이 왔어요.')
  })

  it('읽기 프로그램에 알릴 글', () => {
    expect(announcementText({ kind: 'safe', childName: '김아이' })).toBe(
      '김아이에게서 괜찮아요 응답이 왔어요.',
    )
    expect(
      announcementText({
        kind: 'no-response',
        childName: '김아이',
        remindCount: 1,
      }),
    ).toBe('김아이에게서 아직 응답이 없어요. 재알림 1번째예요.')
  })

  it('연결 안내는 끊겼거나 멈췄을 때, 처음 여는 중이면 보여 주는 값이 있을 때만', () => {
    const on = { online: true, hasData: true }
    expect(connectionNotice('open', on)).toBeNull()
    expect(connectionNotice('connecting', { ...on, hasData: false })).toBeNull()
    expect(connectionNotice('connecting', on)).toBe('실시간 연결 중이에요.')
    expect(connectionNotice('reconnecting', on)).toBe(
      '연결이 끊겨 다시 연결하는 중이에요.',
    )
    expect(connectionNotice('reconnecting', { ...on, online: false })).toBe(
      '인터넷에 연결되어 있지 않아요. 연결되면 아이 상태를 다시 받아요.',
    )
    expect(connectionNotice('stopped', on)).toBe(
      '아이 상태를 실시간으로 받지 못하고 있어요.',
    )
  })

  it('도와줘요 위치 글', () => {
    expect(
      helpLocationText(
        {
          childId: 10,
          childName: '김아이',
          location: {
            latitude: 35.8858,
            longitude: 128.5828,
            accuracyMeters: 24.6,
          },
          respondedAt: '2026-11-25T03:12:45.123456Z',
        },
        NOW,
      ),
    ).toEqual({
      heading: '김아이 위치',
      summary: '위치를 받았어요(오차 약 25m)',
      coordinates: '북위 35.8858, 동경 128.5828',
      receivedAt: '오늘 오후 12시 12분에 받았어요',
    })
    expect(
      helpLocationText({
        childId: 10,
        childName: '김아이',
        location: null,
        respondedAt: null,
      }),
    ).toEqual({
      heading: '김아이 위치',
      summary: '위치를 못 받았어요. 아이에게 전화해 어디 있는지 물어봐 주세요.',
      coordinates: null,
      receivedAt: null,
    })
  })

  it('글에 중간점과 em-dash 를 쓰지 않는다', () => {
    const texts = Object.values(guardianAlertMessages).map((value) =>
      typeof value === 'function'
        ? (value as (...args: unknown[]) => string)('이름', 1)
        : value,
    )
    for (const text of texts) expect(text).not.toMatch(/[·—]/)
  })
})
