import { setupWorker } from 'msw/browser'
import { isScenarioName, scenarios } from '@/mocks/scenarios'

/** 개발 서버에서만 부른다(main.tsx). 모르는 이름이면 default 로 켠다. */
export async function startMockWorker(scenario: string): Promise<void> {
  const name = isScenarioName(scenario) ? scenario : 'default'
  if (name !== scenario) {
    console.warn(
      `[MSW] 모르는 시나리오라 default 로 켭니다: ${scenario}. 쓸 수 있는 값: ${Object.keys(scenarios).join(', ')}`,
    )
  }
  const worker = setupWorker(...scenarios[name])
  // 화면 파일, 이미지 같은 /api 밖 요청은 그대로 보낸다.
  await worker.start({ onUnhandledFrame: 'bypass' })
  console.info(`[MSW] 시나리오: ${name}`)
}
