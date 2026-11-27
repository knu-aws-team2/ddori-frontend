import { QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { pushPublicKeyQuery } from '@/entities/push/api'
import { setPushEnvironment } from '@/features/push/environment'
import {
  SUBSCRIBE_TIMEOUT_MS,
  usePushOptIn,
} from '@/features/push/use-push-opt-in'
import { server } from '@/mocks/node'
import { mockPushSubscriptions } from '@/mocks/push'
import { createFakePushEnvironment } from '@/mocks/push-environment'
import { scenarios } from '@/mocks/scenarios'
import { childToken } from '@/mocks/token'
import { setAccessToken } from '@/shared/api/access-token'
import { createQueryClient } from '@/shared/lib/query-client'

function setup(options: Parameters<typeof createFakePushEnvironment>[0] = {}) {
  const env = createFakePushEnvironment(options)
  setPushEnvironment(env)
  setAccessToken(childToken(10))
  const queryClient = createQueryClient()
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )
  const hook = renderHook(() => usePushOptIn(), { wrapper })
  return { env, queryClient, ...hook }
}

const keyLoaded = (queryClient: ReturnType<typeof createQueryClient>) =>
  waitFor(() =>
    expect(
      queryClient.getQueryData(pushPublicKeyQuery().queryKey),
    ).toBeTruthy(),
  )

describe('usePushOptIn', () => {
  it.each([
    [{ support: 'ios-browser' as const }, 'ios-browser'],
    [{ support: 'unsupported' as const }, 'unsupported'],
    [{ permission: 'denied' as const }, 'denied'],
    [{ permission: 'granted' as const }, 'granted'],
    [{}, 'prompt'],
  ])('시작 상태는 환경에서 정한다 %j', (options, expected) => {
    const { result } = setup(options)
    expect(result.current.state).toBe(expected)
  })

  it('installed 는 홈 화면 앱일 때만 true 다', () => {
    expect(setup().result.current.installed).toBe(false)
    expect(setup({ displayMode: 'standalone' }).result.current.installed).toBe(
      true,
    )
  })

  it('공개키가 있어도 클릭 안에서 권한부터 한 번 묻고 저장한 뒤 done 이 된다', async () => {
    const { env, queryClient, result } = setup()
    const ask = vi.spyOn(env, 'requestPermission')
    await keyLoaded(queryClient)
    act(() => result.current.enable())
    expect(result.current.state).toBe('subscribing')
    await waitFor(() => expect(result.current.state).toBe('done'))
    expect(ask).toHaveBeenCalledTimes(1)
    expect(env.subscribeCalls).toBe(1)
    expect(mockPushSubscriptions().size).toBe(1)
  })

  it('공개키를 아직 못 받았으면 권한부터 묻고 키를 받은 뒤 구독한다', async () => {
    const { env, result } = setup()
    const ask = vi.spyOn(env, 'requestPermission')
    act(() => result.current.enable())
    await waitFor(() => expect(result.current.state).toBe('done'))
    expect(ask).toHaveBeenCalledTimes(1)
    expect(mockPushSubscriptions().size).toBe(1)
  })

  it('키를 기다리다 권한을 거절하면 구독하지 않고 denied 로 끝난다', async () => {
    const { env, result } = setup({ requestResult: 'denied' })
    act(() => result.current.enable())
    await waitFor(() => expect(result.current.state).toBe('denied'))
    expect(env.subscribeCalls).toBe(0)
  })

  it('구독 중 권한을 거절하면 denied 가 된다', async () => {
    const { queryClient, result } = setup({ requestResult: 'denied' })
    await keyLoaded(queryClient)
    act(() => result.current.enable())
    await waitFor(() => expect(result.current.state).toBe('denied'))
    expect(mockPushSubscriptions().size).toBe(0)
  })

  it('권한 요청은 클릭과 같은 호출 안에서 다른 대기보다 먼저 나간다', () => {
    const { env, result } = setup()
    const ask = vi.spyOn(env, 'requestPermission')
    act(() => {
      result.current.enable()
      // act 가 마이크로태스크를 비우기 전에 이미 불려 있어야 한다.
      expect(ask).toHaveBeenCalledTimes(1)
    })
  })

  it('권한 창을 닫으면(default 로 남으면) 구독하지 않고 prompt 로 돌아간다', async () => {
    const { env, queryClient, result } = setup({ requestResult: 'default' })
    await keyLoaded(queryClient)
    act(() => result.current.enable())
    await waitFor(() => expect(result.current.state).toBe('prompt'))
    expect(env.subscribeCalls).toBe(0)
    expect(mockPushSubscriptions().size).toBe(0)
  })

  it('서비스 워커가 조금 늦게 준비돼도 done 에 닿는다', async () => {
    const { result } = setup({ registrationDelayMs: 50 })
    act(() => result.current.enable())
    await waitFor(() => expect(result.current.state).toBe('done'))
  })

  it('등록된 서비스 워커가 없으면 error 가 된다', async () => {
    const { result } = setup({ registration: false })
    act(() => result.current.enable())
    await waitFor(() => expect(result.current.state).toBe('error'))
  })

  it('공개키가 503 이면 unavailable 이고, 다시 해 보면 서버가 살아난 뒤 prompt 로 돌아온다', async () => {
    server.use(...scenarios['push-unavailable'])
    const { result } = setup()
    await waitFor(() => expect(result.current.state).toBe('unavailable'))
    server.resetHandlers()
    act(() => result.current.retry())
    await waitFor(() => expect(result.current.state).toBe('prompt'))
  })

  it('저장이 500 이면 error 이고, 다시 해 보면 done 이 된다', async () => {
    server.use(...scenarios['push-error'])
    const { queryClient, result } = setup()
    await keyLoaded(queryClient)
    act(() => result.current.enable())
    await waitFor(() => expect(result.current.state).toBe('error'))
    server.resetHandlers()
    act(() => result.current.retry())
    await waitFor(() => expect(result.current.state).toBe('done'))
    expect(mockPushSubscriptions().size).toBe(1)
  })

  it('구독이 끝나지 않으면(삼성 인터넷 PWA) 기다리다 error 가 된다', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const { env, queryClient, result } = setup({ subscribeHangs: true })
    await keyLoaded(queryClient)
    act(() => result.current.enable())
    await waitFor(() => expect(env.subscribeCalls).toBe(1))
    expect(result.current.state).toBe('subscribing')
    await act(() => vi.advanceTimersByTimeAsync(SUBSCRIBE_TIMEOUT_MS))
    await waitFor(() => expect(result.current.state).toBe('error'))
    expect(mockPushSubscriptions().size).toBe(0)
  })

  it('삼성 인터넷인지 알려 준다', () => {
    expect(setup({ samsungBrowser: true }).result.current.samsungBrowser).toBe(
      true,
    )
  })
})

describe('usePushOptIn: 화면이 다시 보이면 권한을 다시 읽는다 (#121)', () => {
  /** 다른 앱(휴대폰 설정)에 다녀온 것처럼 화면을 숨겼다가 다시 보이게 한다. */
  function comeBack() {
    const visibility = vi.spyOn(document, 'visibilityState', 'get')
    visibility.mockReturnValue('hidden')
    act(() => {
      window.dispatchEvent(new Event('visibilitychange'))
    })
    visibility.mockReturnValue('visible')
    act(() => {
      window.dispatchEvent(new Event('visibilitychange'))
    })
  }

  it('거절했다가 설정에서 허용하고 돌아오면 알림 켜기(prompt)가 되고, 누르면 권한 창 없이 구독한다', async () => {
    const { env, result } = setup({ permission: 'denied' })
    expect(result.current.state).toBe('denied')

    env.setPermission('granted')
    comeBack()

    expect(result.current.state).toBe('prompt')
    act(() => result.current.enable())
    await waitFor(() => expect(result.current.state).toBe('done'))
    expect(env.subscribeCalls).toBe(1)
    expect(mockPushSubscriptions().size).toBe(1)
  })

  it('거절을 풀어 다시 묻게(default) 해 두고 돌아오면 prompt 가 된다', () => {
    const { env, result } = setup({ permission: 'denied' })

    env.setPermission('default')
    comeBack()

    expect(result.current.state).toBe('prompt')
  })

  it('허용해 둔 권한을 설정에서 끄고 돌아오면 denied 가 된다', () => {
    const { env, result } = setup({ permission: 'granted' })

    env.setPermission('denied')
    comeBack()

    expect(result.current.state).toBe('denied')
  })

  it('가짜 환경도 실제 브라우저처럼 권한을 끄면 구독을 지운다', async () => {
    const { env, result } = setup()
    act(() => result.current.enable())
    await waitFor(() => expect(result.current.state).toBe('done'))
    expect(env.current()).not.toBeNull()

    env.setPermission('denied')

    expect(env.current()).toBeNull()
  })

  it('알림을 켠 뒤 권한이 그대로면 돌아와도 done 이 남는다', async () => {
    const { result } = setup()
    act(() => result.current.enable())
    await waitFor(() => expect(result.current.state).toBe('done'))

    comeBack()

    expect(result.current.state).toBe('done')
  })

  it('켜는 중에 돌아오면 끼어들지 않고 켜기 흐름의 결과를 따른다', async () => {
    const { env, result } = setup({ registrationDelayMs: 100 })
    act(() => result.current.enable())
    await waitFor(() => expect(env.permission()).toBe('granted'))

    env.setPermission('denied')
    comeBack()

    expect(result.current.state).toBe('subscribing')
    // 켜는 사이 권한이 꺼져 구독이 실패하고, 그 흐름이 denied 로 끝낸다.
    await waitFor(() => expect(result.current.state).toBe('denied'))
    expect(mockPushSubscriptions().size).toBe(0)
  })

  it('알림을 지원하지 않는 휴대폰이면 돌아와도 권한을 읽지 않는다', () => {
    const { env, result } = setup({ support: 'unsupported' })
    const read = vi.spyOn(env, 'permission')

    comeBack()

    expect(read).not.toHaveBeenCalled()
    expect(result.current.state).toBe('unsupported')
  })
})
