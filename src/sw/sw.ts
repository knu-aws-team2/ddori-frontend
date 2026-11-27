import { clientsClaim } from 'workbox-core'
import {
  cleanupOutdatedCaches,
  createHandlerBoundToURL,
  precacheAndRoute,
} from 'workbox-precaching'
import { NavigationRoute, registerRoute } from 'workbox-routing'
import { handleNotificationClick, handlePush } from './handlers'

declare const self: ServiceWorkerGlobalScope & {
  __WB_MANIFEST: Array<string | { url: string; revision: string | null }>
}

// 새 워커가 바로 적용되게 한다.
void self.skipWaiting()
clientsClaim()
cleanupOutdatedCaches()
precacheAndRoute(self.__WB_MANIFEST)

// 화면 경로는 index.html 로 보낸다. /api 는 캐시하지 않고 네트워크로 보낸다.
registerRoute(
  new NavigationRoute(createHandlerBoundToURL('/index.html'), {
    denylist: [/^\/api\//],
  }),
)

function readJson(event: PushEvent): unknown {
  try {
    return event.data?.json() ?? null
  } catch {
    return null
  }
}

const matchAll = () =>
  self.clients.matchAll({ type: 'window', includeUncontrolled: true })

self.addEventListener('push', (event) => {
  event.waitUntil(
    handlePush(readJson(event), {
      showNotification: (title, options) =>
        self.registration.showNotification(title, options),
      matchAll,
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(
    handleNotificationClick(event.notification.data, {
      origin: self.location.origin,
      matchAll,
      openWindow: (url) => self.clients.openWindow(url),
    }),
  )
})
