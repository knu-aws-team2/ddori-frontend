import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getVoiceEnvironment } from './voice-environment'

type Listener = (event?: unknown) => void

class FakeUtterance {
  text: string
  lang = ''
  rate = 1
  volume = 1
  voice: unknown = null
  listeners: Record<string, Listener> = {}
  constructor(text: string) {
    this.text = text
  }
  addEventListener(type: string, listener: Listener) {
    this.listeners[type] = listener
  }
  emit(type: string, event?: unknown) {
    this.listeners[type]?.(event)
  }
}

class FakeAudio {
  static instances: FakeAudio[] = []
  src: string
  listeners: Record<string, Listener> = {}
  pause = vi.fn()
  play = vi.fn<() => Promise<void>>(() => Promise.resolve())
  constructor(src: string) {
    this.src = src
    FakeAudio.instances.push(this)
  }
  addEventListener(type: string, listener: Listener) {
    this.listeners[type] = listener
  }
  emit(type: string) {
    this.listeners[type]?.()
  }
}

const createObjectURL = vi.fn<(blob: Blob) => string>()
const revokeObjectURL = vi.fn<(url: string) => void>()
let synth: {
  speak: ReturnType<typeof vi.fn>
  cancel: ReturnType<typeof vi.fn>
  getVoices: ReturnType<typeof vi.fn>
  speaking: boolean
  pending: boolean
}
let utterances: FakeUtterance[]

function handlers() {
  return { onEnd: vi.fn(), onError: vi.fn() }
}

beforeEach(() => {
  FakeAudio.instances = []
  utterances = []
  createObjectURL.mockReset()
  createObjectURL.mockReturnValue('blob:voice-1')
  revokeObjectURL.mockReset()
  Object.defineProperty(URL, 'createObjectURL', {
    value: createObjectURL,
    configurable: true,
    writable: true,
  })
  Object.defineProperty(URL, 'revokeObjectURL', {
    value: revokeObjectURL,
    configurable: true,
    writable: true,
  })
  synth = {
    speak: vi.fn((u: FakeUtterance) => {
      utterances.push(u)
    }),
    cancel: vi.fn(),
    getVoices: vi.fn(() => []),
    speaking: false,
    pending: false,
  }
  vi.stubGlobal('speechSynthesis', synth)
  vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance)
  vi.stubGlobal('Audio', FakeAudio)
})

afterEach(() => {
  Reflect.deleteProperty(URL, 'createObjectURL')
  Reflect.deleteProperty(URL, 'revokeObjectURL')
})

describe('브라우저 음성 어댑터', () => {
  it('아무것도 읽고 있지 않으면 취소하지 않고 바로 ko-KR 0.9 속도로 읽는다', () => {
    getVoiceEnvironment().speak('안녕', handlers())

    expect(synth.cancel).not.toHaveBeenCalled()
    expect(utterances).toHaveLength(1)
    expect(utterances[0].text).toBe('안녕')
    expect(utterances[0].lang).toBe('ko-KR')
    expect(utterances[0].rate).toBe(0.9)
  })

  it('읽는 중이면 취소하고 다음 틱에 읽는다', () => {
    vi.useFakeTimers()
    try {
      synth.speaking = true
      getVoiceEnvironment().speak('안녕', handlers())

      expect(synth.cancel).toHaveBeenCalledTimes(1)
      expect(synth.speak).not.toHaveBeenCalled()

      vi.advanceTimersByTime(0)

      expect(synth.speak).toHaveBeenCalledTimes(1)
      expect(utterances[0].text).toBe('안녕')
    } finally {
      vi.useRealTimers()
    }
  })

  it('대기 중인 발화가 있어도 취소하고 다음 틱에 읽는다', () => {
    vi.useFakeTimers()
    try {
      synth.pending = true
      getVoiceEnvironment().speak('안녕', handlers())

      expect(synth.cancel).toHaveBeenCalledTimes(1)
      expect(synth.speak).not.toHaveBeenCalled()
      vi.advanceTimersByTime(0)
      expect(synth.speak).toHaveBeenCalledTimes(1)
    } finally {
      vi.useRealTimers()
    }
  })

  it('미룬 사이에 stop 하면 읽지 않는다', () => {
    vi.useFakeTimers()
    try {
      synth.speaking = true
      const env = getVoiceEnvironment()
      env.speak('안녕', handlers())
      env.stop()
      vi.advanceTimersByTime(0)

      expect(synth.speak).not.toHaveBeenCalled()
    } finally {
      vi.useRealTimers()
    }
  })

  it('미룬 사이에 새로 재생하면 앞의 발화는 읽지 않는다', () => {
    vi.useFakeTimers()
    try {
      synth.speaking = true
      const env = getVoiceEnvironment()
      env.speak('하나', handlers())
      env.speak('둘', handlers())
      vi.advanceTimersByTime(0)

      expect(utterances.map((u) => u.text)).toEqual(['둘'])
    } finally {
      vi.useRealTimers()
    }
  })

  it('한국어 목소리가 있으면 그 목소리를 쓴다', () => {
    const en = { lang: 'en-US' }
    const ko = { lang: 'ko-KR' }
    synth.getVoices.mockReturnValue([en, ko])

    getVoiceEnvironment().speak('안녕', handlers())

    expect(utterances[0].voice).toBe(ko)
  })

  it('speechSynthesis 가 없으면 지원하지 않는다고 답한다', () => {
    vi.stubGlobal('speechSynthesis', undefined)
    Reflect.deleteProperty(window, 'speechSynthesis')

    expect(getVoiceEnvironment().speechSupported()).toBe(false)
  })

  it('speechSynthesis 와 발화 클래스가 있으면 지원한다고 답한다', () => {
    expect(getVoiceEnvironment().speechSupported()).toBe(true)
  })

  it('발화가 끝나면 onEnd 를 한 번 부른다', () => {
    const h = handlers()
    getVoiceEnvironment().speak('안녕', h)

    utterances[0].emit('end')

    expect(h.onEnd).toHaveBeenCalledTimes(1)
    expect(h.onError).not.toHaveBeenCalled()
  })

  it('interrupted 오류는 무시한다', () => {
    const h = handlers()
    getVoiceEnvironment().speak('안녕', h)

    utterances[0].emit('error', { error: 'interrupted' })

    expect(h.onError).not.toHaveBeenCalled()
    expect(h.onEnd).not.toHaveBeenCalled()
  })

  it('synthesis-failed 오류는 onError 를 한 번 부른다', () => {
    const h = handlers()
    getVoiceEnvironment().speak('안녕', h)

    utterances[0].emit('error', { error: 'synthesis-failed' })

    expect(h.onError).toHaveBeenCalledTimes(1)
  })

  it('playBlob 은 URL 을 만들고 끝나면 revoke 하고 onEnd 를 부른다', () => {
    const h = handlers()
    const blob = new Blob(['a'])
    getVoiceEnvironment().playBlob(blob, h)

    expect(createObjectURL).toHaveBeenCalledWith(blob)
    expect(FakeAudio.instances[0].src).toBe('blob:voice-1')
    expect(FakeAudio.instances[0].play).toHaveBeenCalled()

    FakeAudio.instances[0].emit('ended')

    expect(revokeObjectURL).toHaveBeenCalledWith('blob:voice-1')
    expect(h.onEnd).toHaveBeenCalledTimes(1)
  })

  it('play() 가 거절되면 revoke 하고 onError 를 부른다', async () => {
    const h = handlers()
    vi.stubGlobal(
      'Audio',
      class extends FakeAudio {
        constructor(src: string) {
          super(src)
          this.play = vi.fn(() => Promise.reject(new Error('blocked')))
        }
      },
    )

    getVoiceEnvironment().playBlob(new Blob(['a']), h)
    await vi.waitFor(() => expect(h.onError).toHaveBeenCalledTimes(1))

    expect(revokeObjectURL).toHaveBeenCalledWith('blob:voice-1')
    expect(h.onEnd).not.toHaveBeenCalled()
  })

  it('audio error 이벤트면 revoke 하고 onError 를 부른다', () => {
    const h = handlers()
    getVoiceEnvironment().playBlob(new Blob(['a']), h)

    FakeAudio.instances[0].emit('error')

    expect(revokeObjectURL).toHaveBeenCalledWith('blob:voice-1')
    expect(h.onError).toHaveBeenCalledTimes(1)
  })

  it('stop 은 멈추고 revoke 하고 취소하며 handlers 를 부르지 않는다', () => {
    const h = handlers()
    const env = getVoiceEnvironment()
    env.playBlob(new Blob(['a']), h)
    synth.cancel.mockClear()

    env.stop()
    FakeAudio.instances[0].emit('ended')
    FakeAudio.instances[0].emit('error')

    expect(FakeAudio.instances[0].pause).toHaveBeenCalled()
    expect(revokeObjectURL).toHaveBeenCalledTimes(1)
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:voice-1')
    expect(synth.cancel).toHaveBeenCalled()
    expect(h.onEnd).not.toHaveBeenCalled()
    expect(h.onError).not.toHaveBeenCalled()
  })

  it('stop 뒤에 온 이전 발화의 이벤트는 handlers 를 부르지 않는다', () => {
    const h = handlers()
    const env = getVoiceEnvironment()
    env.speak('안녕', h)

    env.stop()
    utterances[0].emit('end')
    utterances[0].emit('error', { error: 'synthesis-failed' })

    expect(h.onEnd).not.toHaveBeenCalled()
    expect(h.onError).not.toHaveBeenCalled()
  })

  it('새로 재생하면 이전 재생의 handlers 는 더 부르지 않는다', () => {
    const first = handlers()
    const second = handlers()
    const env = getVoiceEnvironment()
    env.speak('하나', first)
    env.speak('둘', second)

    utterances[0].emit('end')
    utterances[1].emit('end')

    expect(first.onEnd).not.toHaveBeenCalled()
    expect(second.onEnd).toHaveBeenCalledTimes(1)
  })

  it('unlockSpeech 는 아무것도 읽고 있지 않으면 소리 없는 빈 발화를 바로 읽는다', () => {
    getVoiceEnvironment().unlockSpeech()

    expect(synth.cancel).not.toHaveBeenCalled()
    expect(utterances).toHaveLength(1)
    expect(utterances[0].text).toBe('')
    expect(utterances[0].volume).toBe(0)
  })

  it('unlockSpeech 는 읽는 중이면 아무것도 하지 않는다', () => {
    synth.speaking = true

    getVoiceEnvironment().unlockSpeech()

    expect(synth.speak).not.toHaveBeenCalled()
    expect(synth.cancel).not.toHaveBeenCalled()
  })

  it('unlockSpeech 뒤에 읽으면 빈 발화를 취소하고 다음 틱에 읽는다', () => {
    vi.useFakeTimers()
    try {
      const env = getVoiceEnvironment()
      env.unlockSpeech()
      synth.pending = true
      const h = handlers()

      env.speak('안녕', h)
      vi.advanceTimersByTime(0)

      expect(synth.cancel).toHaveBeenCalledTimes(1)
      expect(utterances.map((u) => u.text)).toEqual(['', '안녕'])
      utterances[1].emit('end')
      expect(h.onEnd).toHaveBeenCalledTimes(1)
    } finally {
      vi.useRealTimers()
    }
  })
})
