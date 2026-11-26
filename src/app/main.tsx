import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router'
import { Providers } from '@/app/providers'
import { router } from '@/app/routes'
import '@/app/styles.css'

// 개발 서버에서 ?scenario=<이름> 으로 열 때만 MSW 를 켠다. 없으면 실제 backend 로 프록시된다.
// 운영 빌드에서는 import.meta.env.DEV 가 false 라 MSW 코드가 번들에 들어가지 않는다.
async function enableMocking(): Promise<void> {
  if (!import.meta.env.DEV) return
  const scenario = new URLSearchParams(window.location.search).get('scenario')
  if (!scenario) return
  const { startMockWorker } = await import('@/mocks/browser')
  await startMockWorker(scenario)
}

void enableMocking().then(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <Providers>
        <RouterProvider router={router} />
      </Providers>
    </StrictMode>,
  )
})
