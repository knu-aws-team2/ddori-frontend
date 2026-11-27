import type {
  VoiceEnvironment,
  VoicePlaybackHandlers,
} from '@/features/child-alerts/voice-environment'

// 테스트가 쓰는 가짜 음성 환경. 재생 요청을 calls 에 기록하고 finish/fail 로 결과를 흉내 낸다.

export type VoiceCall =
  | { kind: 'blob'; blob: Blob }
  | { kind: 'speak'; text: string }
  | { kind: 'stop' }

export type FakeVoiceEnvironment = VoiceEnvironment & {
  calls: VoiceCall[]
  /** 지금 재생의 onEnd. */
  finish(): void
  /** 지금 재생의 onError. */
  fail(): void
}

export function createFakeVoiceEnvironment(
  options: { speechSupported?: boolean } = {},
): FakeVoiceEnvironment {
  const { speechSupported = true } = options
  let playing: VoicePlaybackHandlers | null = null

  const env: FakeVoiceEnvironment = {
    calls: [],
    speechSupported: () => speechSupported,
    playBlob(blob, handlers) {
      env.calls.push({ kind: 'blob', blob })
      playing = handlers
    },
    speak(text, handlers) {
      env.calls.push({ kind: 'speak', text })
      playing = handlers
    },
    stop() {
      env.calls.push({ kind: 'stop' })
      playing = null
    },
    finish() {
      const handlers = playing
      playing = null
      handlers?.onEnd()
    },
    fail() {
      const handlers = playing
      playing = null
      handlers?.onError()
    },
  }
  return env
}
