import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { pushPublicKeyQuery, savePushSubscription } from '@/entities/push/api'
import { ErrorCode, hasErrorCode } from '@/shared/api/api-error'
import { getPushEnvironment, type PushEnvironment } from './environment'
import { ensureSubscription, toSubscriptionBody } from './subscription'

export type PushOptInState =
  | 'prompt'
  | 'subscribing'
  | 'done'
  | 'granted'
  | 'denied'
  | 'ios-browser'
  | 'unsupported'
  | 'unavailable'
  | 'error'

function initialState(env: PushEnvironment): PushOptInState {
  const support = env.support()
  if (support !== 'supported') return support
  const permission = env.permission()
  if (permission === 'denied') return 'denied'
  if (permission === 'granted') return 'granted'
  return 'prompt'
}

/**
 * 재난 알림 켜기 흐름. 권한 창은 사용자가 누른 동작 안에서만 띄운다.
 * 공개키를 미리 받아 두므로 보통은 네트워크를 기다리지 않고 구독(권한 창)으로 간다.
 */
export function usePushOptIn(): {
  state: PushOptInState
  enable(): void
  retry(): void
} {
  const env = getPushEnvironment()
  const queryClient = useQueryClient()
  const [initial] = useState(() => initialState(env))
  const [override, setOverride] = useState<PushOptInState | null>(null)
  const key = useQuery({
    ...pushPublicKeyQuery(),
    enabled: initial === 'prompt',
  })

  let state: PushOptInState = override ?? initial
  if (
    override === null &&
    initial === 'prompt' &&
    hasErrorCode(key.error, ErrorCode.PUSH_UNAVAILABLE)
  )
    state = 'unavailable'

  async function run(): Promise<void> {
    try {
      let publicKey = queryClient.getQueryData(pushPublicKeyQuery().queryKey)
      if (!publicKey) {
        // 키를 아직 못 받았어도 권한 창은 이 클릭 안에서 먼저 띄운다.
        if ((await env.requestPermission()) === 'denied') {
          setOverride('denied')
          return
        }
        publicKey = await queryClient.fetchQuery(pushPublicKeyQuery())
      }
      const registration = await env.getRegistration()
      if (!registration) {
        setOverride('error')
        return
      }
      const subscription = await ensureSubscription(registration, publicKey)
      await savePushSubscription(toSubscriptionBody(subscription))
      setOverride('done')
    } catch (error) {
      if (hasErrorCode(error, ErrorCode.PUSH_UNAVAILABLE))
        setOverride('unavailable')
      else if (env.permission() === 'denied') setOverride('denied')
      else setOverride('error')
    }
  }

  function enable(): void {
    setOverride('subscribing')
    void run()
  }

  function retry(): void {
    if (state === 'unavailable') {
      setOverride(null)
      void key.refetch()
    } else if (state === 'error') enable()
  }

  return { state, enable, retry }
}
