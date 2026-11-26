import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { routes } from '@/app/routes'
import { problem } from '@/mocks/handlers'
import { server } from '@/mocks/node'
import { scenarios } from '@/mocks/scenarios'
import { guardianToken } from '@/mocks/token'
import { setAccessToken } from '@/shared/api/access-token'
import type { components } from '@/shared/api/schema'
import { renderWithProviders } from '@/shared/test/render-with-providers'

type GuardianAlertResponse = components['schemas']['GuardianAlertResponse']

const ALERTS_PATH = '/api/guardians/me/alerts'
// backend 는 없는 값을 null 로 준다. 명세 타입에는 null 이 없어 바꿔 넣는다.
const NULL = null as unknown as undefined
const MINUTE_MS = 60 * 1000
const ago = (minutes: number) =>
  new Date(Date.now() - minutes * MINUTE_MS).toISOString()

function renderHistory() {
  setAccessToken(guardianToken())
  const user = userEvent.setup()
  return {
    user,
    ...renderWithProviders(routes, { initialEntries: ['/guardian/history'] }),
  }
}

const heading = () =>
  screen.findByRole('heading', { level: 1, name: '알림, 응답 기록' })

const historyItems = () =>
  within(screen.getByRole('list', { name: '알림, 응답 기록' }))
    .getAllByRole('listitem')
    .map((li) => li.textContent)

describe('GuardianHistoryPage', () => {
  it('받은 알림 전체의 알림 수신, 응답, 응답 없음을 최신순으로 보여 준다', async () => {
    const alerts: GuardianAlertResponse[] = [
      {
        id: 5,
        disasterType: '지진',
        issuedAt: ago(10),
        children: [
          {
            childId: 10,
            childName: '김아이',
            reply: { alertId: 5, status: 'SAFE', respondedAt: ago(8) },
            remindCount: 0,
            noResponseSince: NULL,
          },
        ],
      },
      {
        id: 2,
        disasterType: '호우',
        issuedAt: ago(60),
        children: [
          {
            childId: 10,
            childName: '김아이',
            reply: NULL,
            remindCount: 2,
            noResponseSince: ago(55),
          },
        ],
      },
    ]
    server.use(http.get(ALERTS_PATH, () => HttpResponse.json(alerts)))
    renderHistory()
    expect(await heading()).toBeVisible()
    await screen.findByRole('list', { name: '알림, 응답 기록' })
    expect(historyItems()).toEqual([
      expect.stringContaining('김아이에게서 괜찮아요 응답이 왔어요.'),
      expect.stringContaining('지진 재난문자를 아이가 받았어요'),
      expect.stringContaining(
        '김아이에게서 아직 응답이 없어요. 재알림 2번째예요.',
      ),
      expect.stringContaining('호우 재난문자를 아이가 받았어요'),
    ])
    expect(screen.getByText('김보호')).toBeVisible()
  })

  it('기록이 없으면 "기록이 없어요"를 보여 준다 (scenario=empty)', async () => {
    server.use(...scenarios.empty)
    renderHistory()
    expect(await screen.findByText('기록이 없어요')).toBeVisible()
    expect(
      screen.queryByRole('list', { name: '알림, 응답 기록' }),
    ).not.toBeInTheDocument()
  })

  it('불러오지 못하면 오류와 다시 불러오기를 보여 주고, 누르면 다시 받는다', async () => {
    server.use(
      http.get(ALERTS_PATH, () =>
        problem(500, 'INTERNAL_ERROR', '잠시 후 다시 시도해 주세요.'),
      ),
    )
    const { user } = renderHistory()
    expect(await screen.findByText('기록을 불러오지 못했어요.')).toBeVisible()

    server.resetHandlers()
    await user.click(screen.getByRole('button', { name: '기록 다시 불러오기' }))
    expect(
      await screen.findByRole('list', { name: '알림, 응답 기록' }),
    ).toBeVisible()
  })

  it('스트림을 못 열면 오프라인 안내를 보여 준다 (scenario=offline)', async () => {
    server.use(...scenarios.offline)
    renderHistory()
    expect(
      await screen.findByText(
        '인터넷에 연결되어 있지 않아 기록을 불러오지 못했어요.',
      ),
    ).toBeVisible()
  })

  it('불러오는 중이면 안내를 보여 준다 (scenario=loading)', async () => {
    server.use(...scenarios.loading)
    renderHistory()
    expect(await screen.findByText('기록을 불러오는 중이에요.')).toBeVisible()
  })
})
