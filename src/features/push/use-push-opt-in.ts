import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { pushPublicKeyQuery, savePushSubscription } from '@/entities/push/api'
import { ErrorCode, hasErrorCode } from '@/shared/api/api-error'
import { useDocumentVisible } from '@/shared/lib/use-document-visible'
import { getPushEnvironment, type PushSupport } from './environment'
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

// 삼성 인터넷으로 설치한 PWA 처럼 subscribe 가 끝나지 않는 기기가 있다.
// 이 시간이 지나면 실패로 보고 다시 해 보기를 보여 준다.
export const SUBSCRIBE_TIMEOUT_MS = 15_000

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error('푸시 구독이 끝나지 않아요.')),
      ms,
    )
  })
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer))
}

type Permission = {
  value: NotificationPermission
  /** 화면을 연 뒤에 밖(휴대폰이나 브라우저 설정)에서 허용으로 바뀌었다. 아직 구독하지 않았으니 켜기 버튼을 보여 준다. */
  regranted: boolean
}

function baseState(
  support: PushSupport,
  permission: Permission | null,
): PushOptInState {
  if (support !== 'supported') return support
  // 지원하는 브라우저면 권한을 늘 읽어 두므로 null 이 아니다.
  if (permission === null) return 'unsupported'
  if (permission.value === 'denied') return 'denied'
  if (permission.value === 'granted' && !permission.regranted) return 'granted'
  return 'prompt'
}

/**
 * 재난 알림 켜기 흐름. 권한 창은 사용자가 누른 동작 안에서만 띄운다.
 * 권한은 클릭한 즉시 요청하고, 공개키는 미리 받아 두므로 보통은 기다리지 않는다.
 * 화면이 다시 보이면(휴대폰 설정에 다녀오면) 권한을 다시 읽어, 바뀌었으면 상태를 고친다(#121).
 */
export function usePushOptIn(): {
  state: PushOptInState
  /** 홈 화면에 추가한 앱인지. 마운트 때 한 번 읽는다. */
  installed: boolean
  /** 삼성 인터넷이면 크롬으로 설치하라고 안내한다. */
  samsungBrowser: boolean
  enable(): void
  retry(): void
} {
  const env = getPushEnvironment()
  const queryClient = useQueryClient()
  const [support] = useState(() => env.support())
  // 지원하지 않는 브라우저는 Notification 이 없어 권한을 읽으면 예외가 난다. 그래서 지원할 때만 읽는다.
  const [permission, setPermission] = useState<Permission | null>(() =>
    support === 'supported'
      ? { value: env.permission(), regranted: false }
      : null,
  )
  const [installed] = useState(() => env.displayMode() === 'standalone')
  const [override, setOverride] = useState<PushOptInState | null>(null)
  // 마지막으로 읽은 권한. 다시 보일 때 이것과 같으면 그대로 둔다(done, error 를 지키려고).
  const seen = useRef(permission?.value ?? null)
  const initial = baseState(support, permission)
  const key = useQuery({
    ...pushPublicKeyQuery(),
    enabled: initial === 'prompt',
  })

  const visible = useDocumentVisible()
  useEffect(() => {
    if (!visible || seen.current === null) return
    const next = env.permission()
    if (next === seen.current) return
    seen.current = next
    setPermission({ value: next, regranted: next === 'granted' })
    // 켜는 중이면 진행 중인 흐름이 결과를 정한다.
    setOverride((prev) => (prev === 'subscribing' ? prev : null))
  }, [visible, env])

  let state: PushOptInState = override ?? initial
  if (
    override === null &&
    initial === 'prompt' &&
    hasErrorCode(key.error, ErrorCode.PUSH_UNAVAILABLE)
  )
    state = 'unavailable'

  async function run(): Promise<void> {
    try {
      // 사용자 동작이 끝나기 전에, 어떤 await 보다 먼저 권한 창을 띄운다.
      const permission = await env.requestPermission()
      // 거절했으면 denied, 창을 닫았으면 다시 누를 수 있게 prompt 로 둔다.
      // 클릭 밖에서 subscribe 를 부르면 브라우저가 막으므로 여기서 멈춘다.
      if (permission !== 'granted') {
        setOverride(permission === 'denied' ? 'denied' : 'prompt')
        return
      }
      const publicKey =
        queryClient.getQueryData(pushPublicKeyQuery().queryKey) ??
        (await queryClient.fetchQuery(pushPublicKeyQuery()))
      const registration = await env.getRegistration()
      if (!registration) {
        setOverride('error')
        return
      }
      const subscription = await withTimeout(
        ensureSubscription(registration, publicKey),
        SUBSCRIBE_TIMEOUT_MS,
      )
      await savePushSubscription(toSubscriptionBody(subscription))
      setOverride('done')
    } catch (error) {
      if (hasErrorCode(error, ErrorCode.PUSH_UNAVAILABLE))
        setOverride('unavailable')
      else if (env.permission() === 'denied') setOverride('denied')
      // 권한 창을 닫았을 뿐이면 다시 누를 수 있게 prompt 로 돌아간다.
      else if (
        env.permission() === 'default' &&
        error instanceof DOMException &&
        error.name === 'NotAllowedError'
      )
        setOverride('prompt')
      else setOverride('error')
    } finally {
      // 누른 동작으로 바뀐 권한은 다시 보일 때 "바뀌었다"고 보지 않는다.
      seen.current = env.permission()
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

  return {
    state,
    installed,
    samsungBrowser: env.samsungBrowser(),
    enable,
    retry,
  }
}
