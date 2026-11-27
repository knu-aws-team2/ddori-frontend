import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { routes } from '@/app/routes'
import { server } from '@/mocks/node'
import { scenarios } from '@/mocks/scenarios'
import { adminToken } from '@/mocks/token'
import { setAccessToken } from '@/shared/api/access-token'
import { renderWithProviders } from '@/shared/test/render-with-providers'

function renderMockAlertsPage() {
  setAccessToken(adminToken())
  return renderWithProviders(routes, { initialEntries: ['/admin/mock-alerts'] })
}

describe('AdminMockAlertsPage (/admin/mock-alerts)', () => {
  it('발송 폼과 최근 모의 재난문자 내역을 보여 주고 헤더 메뉴 활성화가 구분된다', async () => {
    renderMockAlertsPage()

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: '모의 재난문자 발송',
      }),
    ).toBeInTheDocument()

    const nav = screen.getByRole('navigation', { name: '관리자 메뉴' })
    expect(
      within(nav).getByRole('link', { name: '모의 재난문자' }),
    ).toHaveAttribute('aria-current', 'page')
    expect(
      within(nav).getByRole('link', { name: '훈련 관리' }),
    ).not.toHaveAttribute('aria-current', 'page')

    const historyList = await screen.findByRole('list', {
      name: '최근 모의 재난문자 목록',
    })
    expect(within(historyList).getByText('MOCK-seed-quake')).toBeInTheDocument()
    expect(within(historyList).getByText('MOCK-seed-rain')).toBeInTheDocument()
  })

  it('시나리오 프리셋을 누르면 폼 값과 행동 카드 상태가 바뀐다', async () => {
    const user = userEvent.setup()
    renderMockAlertsPage()

    await screen.findByRole('heading', { level: 1, name: '모의 재난문자 발송' })

    expect(screen.getByText('행동 카드 4장')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: '미세먼지' }))

    expect(screen.getByLabelText('수신 지역')).toHaveValue('대구광역시 전체')
    expect(screen.getByLabelText('재난 종류')).toHaveValue('미세먼지')
    expect(screen.getByText('행동 카드 없음')).toBeInTheDocument()
  })

  it('단어 풀이는 원문 보기를 펼쳤을 때 함께 표시된다', async () => {
    const user = userEvent.setup()
    renderMockAlertsPage()

    await screen.findByRole('list', { name: '최근 모의 재난문자 목록' })

    expect(screen.queryByText('호우경보')).not.toBeInTheDocument()

    const toggleButtons = screen.getAllByRole('button', { name: '원문 보기' })
    await user.click(toggleButtons[1])

    expect(screen.getByText('호우경보')).toBeInTheDocument()
    expect(screen.getByText('하천변')).toBeInTheDocument()
  })

  it('최근 발송 내역이 5건을 넘으면 처음에는 5건만 보여 주고 더보기로 펼칠 수 있다', async () => {
    const user = userEvent.setup()
    server.use(
      http.get('/api/mock/disaster-messages', () =>
        HttpResponse.json(
          Array.from({ length: 7 }, (_, index) => ({
            alertId: 20 - index,
            serialNumber: `MOCK-item-${index + 1}`,
            regionName: '대구광역시 북구',
            disasterType: '지진',
            emergencyStep: '긴급재난',
            issuedAt: '2026-11-27T05:00:00Z',
            originalMessage: `[시연] 테스트 원문 ${index + 1}`,
            easyMessage: `쉬운 말 안내 ${index + 1}`,
            conversionStatus: 'DONE',
            terms: [],
          })),
        ),
      ),
    )

    renderMockAlertsPage()

    const historyList = await screen.findByRole('list', {
      name: '최근 모의 재난문자 목록',
    })
    expect(within(historyList).getAllByRole('listitem')).toHaveLength(5)
    expect(
      within(historyList).queryByText('MOCK-item-6'),
    ).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: '더보기 (2건 더)' }))

    expect(within(historyList).getAllByRole('listitem')).toHaveLength(7)
    expect(within(historyList).getByText('MOCK-item-7')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: '접기' }))
    expect(within(historyList).getAllByRole('listitem')).toHaveLength(5)
  })

  it('지역 드롭다운에서 시도와 시군구를 골라 수신 지역에 적용하고 추가할 수 있다', async () => {
    const user = userEvent.setup()
    renderMockAlertsPage()

    const sidoSelect = await screen.findByLabelText('시도 선택')
    await user.selectOptions(sidoSelect, '대구광역시')

    const applyRegion = screen.getByRole('button', { name: '적용' })
    await user.click(applyRegion)
    expect(screen.getByLabelText('수신 지역')).toHaveValue('대구광역시 전체')

    const sigunguSelect = screen.getByLabelText('시군구 선택')
    await user.selectOptions(sigunguSelect, '대구광역시 북구')
    await user.click(applyRegion)
    expect(screen.getByLabelText('수신 지역')).toHaveValue('대구광역시 북구')

    await user.selectOptions(sigunguSelect, '대구광역시 중구')
    await user.click(screen.getByRole('button', { name: '추가' }))
    expect(screen.getByLabelText('수신 지역')).toHaveValue(
      '대구광역시 북구, 대구광역시 중구',
    )
  })

  it('모의 재난문자를 보내면 201 결과를 보여 주고 같은 일련번호 재발송 시 중복 안내를 보여 준다', async () => {
    const user = userEvent.setup()
    renderMockAlertsPage()

    await screen.findByRole('list', { name: '최근 모의 재난문자 목록' })

    await user.click(
      screen.getByRole('button', { name: '모의 재난문자 보내기' }),
    )

    expect(await screen.findByRole('status')).toHaveTextContent(
      '모의 재난문자를 보냈어요.',
    )

    const duplicateButtons = await screen.findAllByRole('button', {
      name: '같은 번호 채우기',
    })
    await user.click(duplicateButtons[0])

    expect(screen.getByLabelText('일련번호')).toHaveValue('MOCK-auto-1')

    await user.click(
      screen.getByRole('button', { name: '모의 재난문자 보내기' }),
    )

    expect(await screen.findByRole('status')).toHaveTextContent(
      '같은 일련번호의 알림이 이미 있어요.',
    )
  })

  it('잘못된 입력이면 서버를 부르지 않고 필드 오류를 보여 준다', async () => {
    const user = userEvent.setup()
    renderMockAlertsPage()

    await screen.findByRole('heading', { level: 1, name: '모의 재난문자 발송' })

    await user.clear(screen.getByLabelText('수신 지역'))
    await user.type(screen.getByLabelText('수신 지역'), '전체')
    await user.clear(screen.getByLabelText('재난문자 원문'))

    await user.click(
      screen.getByRole('button', { name: '모의 재난문자 보내기' }),
    )

    expect(
      screen.getByText(/단독 "전체"는 매칭되지 않아요/),
    ).toBeInTheDocument()
    expect(
      screen.getByText('재난문자 내용을 입력해 주세요.'),
    ).toBeInTheDocument()
  })

  it('빈 목록이면 안내 문구를 보여 준다', async () => {
    server.use(...scenarios.empty)
    renderMockAlertsPage()

    expect(
      await screen.findByText('보낸 모의 재난문자가 없어요'),
    ).toBeInTheDocument()
  })

  it('발송 내역 조회에 실패하면 오류 안내와 다시 불러오기 버튼을 보여 준다', async () => {
    server.use(...scenarios.error)
    const user = userEvent.setup()
    renderMockAlertsPage()

    expect(
      await screen.findByText('발송 내역을 불러오지 못했어요'),
    ).toBeInTheDocument()

    server.resetHandlers()
    await user.click(screen.getByRole('button', { name: '다시 불러오기' }))

    expect(
      await screen.findByRole('list', { name: '최근 모의 재난문자 목록' }),
    ).toBeInTheDocument()
  })

  it('오프라인이면 네트워크 오류 안내를 보여 준다', async () => {
    server.use(...scenarios.offline)
    renderMockAlertsPage()

    expect(
      await screen.findByText('인터넷 연결을 확인해 주세요'),
    ).toBeInTheDocument()
  })
})
