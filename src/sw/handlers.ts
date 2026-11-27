import {
  parsePushPayload,
  safePushUrl,
  type PushType,
} from '../entities/push/payload'

export type SwMessage =
  | { kind: 'ddori:push'; type: PushType; alertId: number }
  | { kind: 'ddori:navigate'; url: string }

export type SwClient = {
  url: string
  focus(): Promise<unknown>
  postMessage(message: SwMessage): void
}

export const FALLBACK_NOTIFICATION = {
  title: '또리',
  body: '새 알림이 왔어요.',
  url: '/',
}

// push 이벤트의 data 를 JSON 으로 읽는다. 없거나 JSON 이 아니면 null 이다.
export function readPushJson(
  data: { json(): unknown } | null | undefined,
): unknown {
  try {
    return data?.json() ?? null
  } catch {
    return null
  }
}

const ICON = '/icons/icon-192.png'
const BADGE = '/icons/badge-96.png'

export async function handlePush(
  raw: unknown,
  deps: {
    showNotification(
      title: string,
      options: NotificationOptions & { renotify?: boolean },
    ): Promise<void>
    matchAll(): Promise<readonly SwClient[]>
  },
): Promise<void> {
  const payload = parsePushPayload(raw)
  if (!payload) {
    await deps.showNotification(FALLBACK_NOTIFICATION.title, {
      body: FALLBACK_NOTIFICATION.body,
      icon: ICON,
      badge: BADGE,
      lang: 'ko',
      data: { url: FALLBACK_NOTIFICATION.url },
    })
    return
  }
  await deps.showNotification(payload.title, {
    body: payload.body,
    icon: ICON,
    badge: BADGE,
    // 보호자 푸시는 아이별로 따로 쌓이도록 childId 를 tag 에 넣는다.
    tag:
      payload.childId === undefined
        ? `${payload.type}-${payload.alertId}`
        : `${payload.type}-${payload.alertId}-${payload.childId}`,
    // 같은 tag 로 다시 와도(재알림, 답장 변경) 소리와 진동을 낸다.
    renotify: true,
    lang: 'ko',
    data: { url: payload.url },
  })
  const clients = await deps.matchAll()
  for (const client of clients) {
    client.postMessage({
      kind: 'ddori:push',
      type: payload.type,
      alertId: payload.alertId,
    })
  }
}

export async function handleNotificationClick(
  data: unknown,
  deps: {
    origin: string
    matchAll(): Promise<readonly SwClient[]>
    openWindow(url: string): Promise<unknown>
  },
): Promise<void> {
  const rawUrl =
    typeof data === 'object' && data !== null
      ? (data as { url?: unknown }).url
      : undefined
  const url = safePushUrl(rawUrl)
  const clients = await deps.matchAll()
  const sameOrigin = clients.find((c) => new URL(c.url).origin === deps.origin)
  if (sameOrigin) {
    sameOrigin.postMessage({ kind: 'ddori:navigate', url })
    try {
      await sameOrigin.focus()
    } catch {
      // focus 가 막히면 새 창으로 연다.
      await deps.openWindow(url)
    }
    return
  }
  await deps.openWindow(url)
}
