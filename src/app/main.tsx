import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router'
import { Providers } from '@/app/providers'
import { router } from '@/app/routes'
import { registerServiceWorker } from '@/app/register-service-worker'
import '@/app/styles.css'

// 개발 서버에서 ?scenario=<이름> 으로 열 때만 MSW 를 켠다. 없으면 실제 backend 로 프록시된다.
// 운영 빌드에서는 import.meta.env.DEV 가 false 라 MSW 코드가 번들에 들어가지 않는다.
async function enableMocking(): Promise<void> {
  if (!import.meta.env.DEV) return
  const params = new URLSearchParams(window.location.search)
  const scenario = params.get('scenario')
  if (!scenario) return
  const { startMockWorker } = await import('@/mocks/browser')
  // ?tmap=real 이면 TMAP 보행자 경로만 실제 서버로 보낸다(.env.local 에 실제 키가 있어야 한다).
  await startMockWorker(scenario, { realTmap: params.get('tmap') === 'real' })
  // 푸시 화면도 시나리오에 맞는 가짜 브라우저 환경으로 확인한다.
  const { setPushEnvironment } = await import('@/features/push/environment')
  const { pushEnvironmentFor } = await import('@/mocks/push-environment')
  setPushEnvironment(pushEnvironmentFor(scenario))
  // 소리로 듣기도 시나리오에 맞는 음성 환경으로 확인한다. voice-unsupported 만 가짜이고 나머지는 실제 브라우저다.
  const { setVoiceEnvironment } =
    await import('@/features/child-alerts/voice-environment')
  const { voiceEnvironmentFor } = await import('@/mocks/voice-environment')
  setVoiceEnvironment(voiceEnvironmentFor(scenario))
}

// MSW 를 켜지 못해도(예: 폰에서 http://192.168.x.x 로 열어 Service Worker 를 못 쓸 때) 화면은 그린다.
void enableMocking()
  .catch((error: unknown) => {
    console.error('[MSW] 시작하지 못해 MSW 없이 엽니다.', error)
  })
  .finally(() => {
    createRoot(document.getElementById('root')!).render(
      <StrictMode>
        <Providers>
          <RouterProvider router={router} />
        </Providers>
      </StrictMode>,
    )
    registerServiceWorker()
  })
