import type {
  VoiceEnvironment,
  VoicePlaybackHandlers,
} from '@/features/child-alerts/voice-environment'

// 테스트가 쓰는 가짜 음성 환경. 재생 요청을 calls 에 기록하고 finish/fail 로 결과를 흉내 낸다.

export type VoiceCall =
  | { kind: 'blob'; blob: Blob }
  | { kind: 'speak'; text: string }
  | { kind: 'stop' }
  | { kind: 'unlock' }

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
    unlockSpeech() {
      env.calls.push({ kind: 'unlock' })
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

/** 개발 서버 ?scenario= 용. voice-unsupported 만 브라우저 음성이 없는 환경이고, 나머지는 실제 브라우저(null)다. */
export function voiceEnvironmentFor(scenario: string): VoiceEnvironment | null {
  return scenario === 'voice-unsupported'
    ? createFakeVoiceEnvironment({ speechSupported: false })
    : null
}
