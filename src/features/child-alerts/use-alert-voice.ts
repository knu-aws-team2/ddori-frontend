import { useQuery } from '@tanstack/react-query'
import { useCallback, useEffect, useState } from 'react'
import { childAlertVoiceQuery } from '@/entities/alert/api'
import { getVoiceEnvironment } from '@/features/child-alerts/voice-environment'
import { isApiError } from '@/shared/api/api-error'

export type AlertVoiceState =
  'hidden' | 'listen' | 'replay' | 'preparing' | 'playing'

type Phase = 'idle' | 'preparing' | 'playing'

// 문장(알림 id + 글)마다 따로 가진다. key 가 달라지면 처음 상태로 본다.
type Local = {
  key: string
  phase: Phase
  heard: boolean
  /** 받아 둔 음성 재생이 실패해 브라우저 음성으로 바꿨다. */
  speechOnly: boolean
  /** 더 읽어 줄 방법이 없다. */
  dead: boolean
}

type Source =
  | { kind: 'pending' }
  | { kind: 'blob'; blob: Blob }
  | { kind: 'speech' }
  | { kind: 'hidden' }

const initial = (key: string): Local => ({
  key,
  phase: 'idle',
  heard: false,
  speechOnly: false,
  dead: false,
})

/** 알림이 없거나 볼 수 없는 경우(401, 403, 404)만 숨긴다. 그 밖의 실패는 화면 문장을 브라우저 음성으로 읽는다. */
function canFallBack(error: unknown): boolean {
  if (!isApiError(error) || error.kind !== 'problem') return true
  return ![401, 403, 404].includes(error.status ?? 0)
}

/** 알림 문장을 소리로 읽어 주는 상태. 재생은 누른 그 자리에서 바로 시작한다(iOS 사용자 동작 제약). */
export function useAlertVoice(
  alertId: number,
  text: string,
): { state: AlertVoiceState; press: () => void } {
  const key = `${alertId}:${text}`
  const query = useQuery(childAlertVoiceQuery(alertId, text))
  const [stored, setStored] = useState<Local>(() => initial(key))
  const local = stored.key === key ? stored : initial(key)

  const patch = useCallback((forKey: string, change: Partial<Local>) => {
    setStored((prev) => ({
      ...(prev.key === forKey ? prev : initial(forKey)),
      ...change,
    }))
  }, [])

  const speechSupported = getVoiceEnvironment().speechSupported()
  let source: Source
  if (local.dead) source = { kind: 'hidden' }
  else if (local.speechOnly) source = { kind: 'speech' }
  else if (query.data) source = { kind: 'blob', blob: query.data }
  else if (query.isError) {
    source =
      canFallBack(query.error) && speechSupported
        ? { kind: 'speech' }
        : { kind: 'hidden' }
  } else source = { kind: 'pending' }

  // outsideGesture: 누른 그 자리가 아니라 나중에(응답이 온 뒤, 음성 재생이 실패한 뒤) 시작한 재생.
  // 사용자 동작 밖이라 브라우저가 거절할 수 있다(iOS). 이 실패는 방법이 없다는 뜻이 아니라서,
  // 숨기지 않고 다음 탭(진짜 사용자 동작)에서 다시 시도하게 둔다.
  const playSpeech = useCallback(
    (outsideGesture: boolean) => {
      getVoiceEnvironment().speak(text, {
        onEnd: () => patch(key, { phase: 'idle', heard: true }),
        onError: () =>
          patch(
            key,
            outsideGesture ? { phase: 'idle' } : { phase: 'idle', dead: true },
          ),
      })
    },
    [key, text, patch],
  )

  const playBlob = useCallback(
    (blob: Blob, outsideGesture: boolean) => {
      getVoiceEnvironment().playBlob(blob, {
        onEnd: () => patch(key, { phase: 'idle', heard: true }),
        onError: () => {
          if (outsideGesture) {
            patch(key, { phase: 'idle' })
          } else if (getVoiceEnvironment().speechSupported()) {
            patch(key, { phase: 'playing', speechOnly: true })
            // 재생 실패는 비동기로 오므로 이 읽기도 사용자 동작 밖이다.
            playSpeech(true)
          } else {
            patch(key, { phase: 'idle', dead: true })
          }
        },
      })
    },
    [key, patch, playSpeech],
  )

  const play = useCallback(
    (from: Source, outsideGesture: boolean) => {
      if (from.kind === 'blob') playBlob(from.blob, outsideGesture)
      else if (from.kind === 'speech') playSpeech(outsideGesture)
    },
    [playBlob, playSpeech],
  )

  // 문장이 바뀌거나 화면을 떠나면 읽던 소리를 멈춘다.
  useEffect(() => {
    const env = getVoiceEnvironment()
    return () => env.stop()
  }, [key])

  // 받는 중에 눌렀다면 결과가 나온 뒤 바로 읽는다.
  const waiting = local.phase === 'preparing'
  useEffect(() => {
    if (!waiting || source.kind === 'pending') return
    // 읽을 방법이 없으면 상태가 hidden 이라 따로 지울 것이 없다.
    if (source.kind === 'hidden') return
    // 재생을 시작하면 이 단계는 playing 으로 보이고(아래 state), 끝나면 콜백이 idle 로 돌린다.
    play(source, true)
    // source 는 이 값들로 정해진다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waiting, source.kind, query.data])

  const press = useCallback(() => {
    if (source.kind === 'pending') {
      patch(key, { phase: 'preparing' })
      // 응답이 실패해 브라우저 음성으로 읽게 되면 그 읽기는 사용자 동작 밖이다. 지금(누른 자리에서) 풀어 둔다.
      if (speechSupported) getVoiceEnvironment().unlockSpeech()
      return
    }
    if (source.kind === 'hidden') return
    patch(key, { phase: 'playing' })
    play(source, false)
  }, [source, key, patch, play, speechSupported])

  let state: AlertVoiceState
  if (source.kind === 'hidden') state = 'hidden'
  else if (local.phase === 'playing') state = 'playing'
  else if (local.phase === 'preparing')
    state = source.kind === 'pending' ? 'preparing' : 'playing'
  else state = local.heard ? 'replay' : 'listen'

  return { state, press }
}
