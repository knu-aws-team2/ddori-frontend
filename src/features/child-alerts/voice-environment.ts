// 브라우저 소리 재생(Audio, speechSynthesis)을 한곳에 모은 어댑터. 테스트는 가짜 환경을 끼운다.

export type VoicePlaybackHandlers = { onEnd: () => void; onError: () => void }

export type VoiceEnvironment = {
  speechSupported(): boolean
  /** object URL 을 만들어 재생한다. 끝나거나 실패하거나 stop 되면 revoke 한다. */
  playBlob(blob: Blob, handlers: VoicePlaybackHandlers): void
  /** 이전 발화를 cancel() 한 뒤 ko-KR 로 읽는다. */
  speak(text: string, handlers: VoicePlaybackHandlers): void
  /** 재생 중인 소리와 발화를 멈추고 남은 URL 을 revoke 한다. 이때 handlers 는 부르지 않는다. */
  stop(): void
}

// 재생마다 번호를 올려, stop 이나 새 재생 뒤에 늦게 오는 이전 재생의 이벤트를 버린다.
let generation = 0
let releaseAudio: (() => void) | null = null

function hasSpeech(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined'
  )
}

function stopPlayback(): void {
  generation += 1
  releaseAudio?.()
  releaseAudio = null
  if (hasSpeech()) window.speechSynthesis.cancel()
}

const browserEnvironment: VoiceEnvironment = {
  speechSupported: hasSpeech,
  playBlob(blob, handlers) {
    stopPlayback()
    const mine = generation
    const url = URL.createObjectURL(blob)
    const audio = new Audio(url)
    let released = false
    const release = () => {
      if (released) return
      released = true
      URL.revokeObjectURL(url)
    }
    releaseAudio = () => {
      audio.pause()
      release()
    }
    const finish = (callback: () => void) => {
      if (mine !== generation) return
      release()
      callback()
    }
    audio.addEventListener('ended', () => finish(handlers.onEnd))
    audio.addEventListener('error', () => finish(handlers.onError))
    audio.play().catch(() => finish(handlers.onError))
  },
  speak(text, handlers) {
    stopPlayback()
    const mine = generation
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = 'ko-KR'
    utterance.rate = 0.9
    const korean = window.speechSynthesis
      .getVoices()
      .find((voice) => voice.lang.startsWith('ko'))
    if (korean) utterance.voice = korean
    utterance.addEventListener('end', () => {
      if (mine === generation) handlers.onEnd()
    })
    utterance.addEventListener('error', (event) => {
      if (mine !== generation) return
      // 우리가 멈춘 발화가 남기는 오류는 실패가 아니다.
      if (event.error === 'interrupted' || event.error === 'canceled') return
      handlers.onError()
    })
    window.speechSynthesis.speak(utterance)
  },
  stop: stopPlayback,
}

let current: VoiceEnvironment | null = null

export function getVoiceEnvironment(): VoiceEnvironment {
  return current ?? browserEnvironment
}

/** null 이면 브라우저 구현으로 돌아간다. */
export function setVoiceEnvironment(env: VoiceEnvironment | null): void {
  current = env
}
