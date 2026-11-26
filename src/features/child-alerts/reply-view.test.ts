import { describe, expect, it } from 'vitest'
import {
  replyViewMessage,
  replyViewOf,
  type ReplyProgress,
  type ReplyView,
} from '@/features/child-alerts/reply-view'

const IDLE: ReplyProgress = {
  saved: null,
  sending: null,
  slow: false,
  sendingLocation: false,
  locationNotice: null,
  failure: null,
}

describe('replyViewOf', () => {
  it.each([
    ['응답 전', {}, { kind: 'none' }],
    [
      '보내는 중',
      { sending: 'HELP', saved: 'SAFE' },
      { kind: 'saving', status: 'HELP', slow: false },
    ],
    ['괜찮아요 저장', { saved: 'SAFE' }, { kind: 'safe' }],
    ['도와줘요 저장', { saved: 'HELP' }, { kind: 'help' }],
    [
      '도와줘요 저장, 위치 보내는 중',
      { saved: 'HELP', sendingLocation: true },
      { kind: 'helpLocating' },
    ],
    [
      '도와줘요 저장, 위치 실패',
      { saved: 'HELP', locationNotice: 'unavailable' },
      { kind: 'helpLocationFailed', reason: 'unavailable' },
    ],
    [
      '실패',
      {
        saved: 'HELP',
        sending: 'SAFE',
        failure: { status: 'SAFE', reason: 'offline' },
      },
      {
        kind: 'error',
        status: 'SAFE',
        reason: 'offline',
        canRetry: true,
        saved: 'HELP',
      },
    ],
    [
      '응답할 수 없는 알림',
      { failure: { status: 'HELP', reason: 'notFound' } },
      {
        kind: 'error',
        status: 'HELP',
        reason: 'notFound',
        canRetry: false,
        saved: null,
      },
    ],
  ] as const)('%s', (_, progress, view) => {
    expect(replyViewOf({ ...IDLE, ...progress })).toEqual(view)
  })

  it('괜찮아요가 저장됐으면 남은 위치 안내는 보지 않는다', () => {
    expect(
      replyViewOf({ ...IDLE, saved: 'SAFE', locationNotice: 'notSent' }),
    ).toEqual({ kind: 'safe' })
  })
})

describe('replyViewMessage', () => {
  it('상태마다 아이가 읽을 문구를 준다', () => {
    expect(replyViewMessage({ kind: 'none' })).toBeNull()
    expect(
      replyViewMessage({ kind: 'saving', status: 'SAFE', slow: true }),
    ).toBe('아직 보내는 중이에요. 급하면 옆에 있는 어른에게 바로 말해요.')
    expect(replyViewMessage({ kind: 'helpLocating' })).toBe(
      '도와줘요 응답을 저장했어요. 내 위치를 보내고 있어요.',
    )
    expect(
      replyViewMessage({
        kind: 'error',
        status: 'SAFE',
        reason: 'timeout',
        canRetry: true,
        saved: null,
      }),
    ).toBe('아직 못 보냈어요. 답이 오지 않아요. 옆에 있는 어른에게도 말해요.')
  })

  it('문구에 중간점과 em-dash 를 쓰지 않는다', () => {
    const views: ReplyView[] = [
      { kind: 'saving', status: 'SAFE', slow: false },
      { kind: 'safe' },
      { kind: 'help' },
      { kind: 'helpLocating' },
      { kind: 'helpLocationFailed', reason: 'notSent' },
      ...(['offline', 'timeout', 'general', 'notFound'] as const).map(
        (reason): ReplyView => ({
          kind: 'error',
          status: 'HELP',
          reason,
          canRetry: true,
          saved: null,
        }),
      ),
    ]
    for (const view of views) {
      expect(replyViewMessage(view)).not.toMatch(/[·—]/)
    }
  })
})
