// 브라우저 소리 재생(Audio, speechSynthesis)을 한곳에 모은 어댑터. 테스트는 가짜 환경을 끼운다.

export type VoicePlaybackHandlers = { onEnd: () => void; onError: () => void }

export type VoiceEnvironment = {
  speechSupported(): boolean
  /** object URL 을 만들어 재생한다. 끝나거나 실패하거나 stop 되면 revoke 한다. */
  playBlob(blob: Blob, handlers: VoicePlaybackHandlers): void
  /** 읽던 발화가 있으면 cancel() 하고 한 틱 뒤에, 없으면 바로 ko-KR 로 읽는다. */
  speak(text: string, handlers: VoicePlaybackHandlers): void
  /** 재생 중인 소리와 발화를 멈추고 남은 URL 을 revoke 한다. 이때 handlers 는 부르지 않는다. */
  stop(): void
  /**
   * 사용자 동작 안에서 부른다. 소리 없는 빈 발화를 한 번 읽어 두어, 뒤에 사용자 동작 밖에서 부른 speak() 도
   * iOS 가 막지 않게 한다. 이미 읽는 중이면 아무것도 하지 않는다.
   */
  unlockSpeech(): void
}

// 재생마다 번호를 올려, stop 이나 새 재생 뒤에 늦게 오는 이전 재생의 이벤트를 버린다.
let generation = 0
let releaseAudio: (() => void) | null = null
// 읽는 중인 발화를 잡아 둔다. 참조가 없으면 Chromium 이 발화 객체를 치워 end 이벤트가 오지 않을 수 있다.
let currentUtterance: SpeechSynthesisUtterance | null = null

function hasSpeech(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined'
  )
}

function releasePlayback(): void {
  generation += 1
  releaseAudio?.()
  releaseAudio = null
  currentUtterance = null
}

function stopPlayback(): void {
  releasePlayback()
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
    releasePlayback()
    const mine = generation
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = 'ko-KR'
    utterance.rate = 0.9
    const korean = window.speechSynthesis
      .getVoices()
      .find((voice) => voice.lang.startsWith('ko'))
    if (korean) utterance.voice = korean
    currentUtterance = utterance
    utterance.addEventListener('end', () => {
      if (mine !== generation) return
      currentUtterance = null
      handlers.onEnd()
    })
    utterance.addEventListener('error', (event) => {
      if (mine !== generation) return
      // 우리가 멈춘 발화가 남기는 오류는 실패가 아니다.
      if (event.error === 'interrupted' || event.error === 'canceled') return
      currentUtterance = null
      handlers.onError()
    })
    const synth = window.speechSynthesis
    if (synth.speaking || synth.pending) {
      // Chrome 은 cancel() 과 같은 틱에 부른 speak() 를 조용히 버릴 수 있어 한 틱 미룬다.
      synth.cancel()
      setTimeout(() => {
        if (mine === generation && currentUtterance)
          synth.speak(currentUtterance)
      }, 0)
    } else {
      // 처음 누른 경우는 사용자 동작 안에서 바로 읽어야 한다(iOS).
      synth.speak(utterance)
    }
  },
  stop: stopPlayback,
  unlockSpeech() {
    if (!hasSpeech()) return
    const synth = window.speechSynthesis
    if (synth.speaking || synth.pending) return
    const silent = new SpeechSynthesisUtterance('')
    silent.volume = 0
    synth.speak(silent)
  },
}

let current: VoiceEnvironment | null = null

export function getVoiceEnvironment(): VoiceEnvironment {
  return current ?? browserEnvironment
}

/** null 이면 브라우저 구현으로 돌아간다. */
export function setVoiceEnvironment(env: VoiceEnvironment | null): void {
  current = env
}
