import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, vi } from 'vitest'
import { clearDismissedAlerts } from '@/entities/alert/dismissed'
import { clearRedirectedAlert } from '@/entities/alert/redirected'
import { setVoiceEnvironment } from '@/features/child-alerts/voice-environment'
import { setPushEnvironment } from '@/features/push/environment'
import { resetMockAdmin } from '@/mocks/admin'
import { resetMockAdminTraining } from '@/mocks/admin-training'
import { resetMockDb } from '@/mocks/db'
import { server } from '@/mocks/node'
import { resetMockPush } from '@/mocks/push'
import { resetAlertArrives } from '@/mocks/scenarios'
import { resetTrainingMock } from '@/mocks/training'
import { resetHomeGreeting } from '@/pages/child/home-greeting'
import { clearTestQueryClients } from '@/shared/test/render-with-providers'

// 여러 파일을 함께 돌려 CPU 가 바쁘면 첫 화면이 1초를 넘길 때가 있다. 기본 1초 대기는 너무 짧다.
configure({ asyncUtilTimeout: 3_000 })

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterEach(() => {
  // 가짜 타이머를 남긴 테스트가 있어도 다음 테스트는 진짜 타이머로 시작한다.
  vi.useRealTimers()
  // 화면을 먼저 내려 열린 스트림과 진행 중인 요청을 끊은 뒤에 핸들러와 데이터, 토큰을 돌린다.
  cleanup()
  clearTestQueryClients()
  server.resetHandlers()
  resetMockDb()
  resetTrainingMock()
  resetMockAdmin()
  resetMockAdminTraining()
  resetMockPush()
  resetAlertArrives()
  clearDismissedAlerts()
  clearRedirectedAlert()
  resetHomeGreeting()
  localStorage.clear()
  setPushEnvironment(null)
  setVoiceEnvironment(null)
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})
afterAll(() => server.close())
