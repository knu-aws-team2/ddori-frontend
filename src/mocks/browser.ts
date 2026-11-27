import { http, passthrough } from 'msw'
import { setupWorker } from 'msw/browser'
import { TMAP_PEDESTRIAN_ENDPOINT } from '@/features/shelters/walking-route'
import { isScenarioName, scenarios } from '@/mocks/scenarios'

export type MockWorkerOptions = {
  /** true 면 TMAP 보행자 경로 요청만 MSW 가 받지 않고 실제 TMAP 서버로 보낸다(?tmap=real) */
  realTmap?: boolean
}

/** 개발 서버에서만 부른다(main.tsx). 모르는 이름이면 default 로 켠다. */
export async function startMockWorker(
  scenario: string,
  { realTmap = false }: MockWorkerOptions = {},
): Promise<void> {
  const name = isScenarioName(scenario) ? scenario : 'default'
  if (name !== scenario) {
    console.warn(
      `[MSW] 모르는 시나리오라 default 로 켭니다: ${scenario}. 쓸 수 있는 값: ${Object.keys(scenarios).join(', ')}`,
    )
  }
  // 먼저 맞는 핸들러가 이기므로 맨 앞에 두어 시나리오의 TMAP 핸들러보다 먼저 받는다.
  const realTmapHandlers = realTmap
    ? [http.post(TMAP_PEDESTRIAN_ENDPOINT, () => passthrough())]
    : []
  const worker = setupWorker(...realTmapHandlers, ...scenarios[name])
  // 화면 파일, 이미지 같은 /api 밖 요청은 그대로 보낸다.
  await worker.start({ onUnhandledFrame: 'bypass' })
  console.info(
    `[MSW] 시나리오: ${name}${realTmap ? ' (TMAP 경로는 실제 서버)' : ''}`,
  )
}
