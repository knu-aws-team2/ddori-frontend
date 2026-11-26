import { describe, expect, it } from 'vitest'
import {
  DEFAULT_MOCK_ALERT_FORM,
  appendRegion,
  hasActionCards,
  toMockAlertRequest,
  validateMockAlertForm,
} from '@/features/admin-mock-alerts/presets'

describe('admin mock alert helpers', () => {
  it('빈 일련번호는 요청 본문에서 제외한다', () => {
    const req = toMockAlertRequest({
      ...DEFAULT_MOCK_ALERT_FORM,
      serialNumber: '   ',
    })
    expect('serialNumber' in req).toBe(false)
    expect(req.regionName).toBe('대구광역시 북구')
  })

  it('일련번호가 있으면 앞뒤 공백을 정리해 포함한다', () => {
    const req = toMockAlertRequest({
      ...DEFAULT_MOCK_ALERT_FORM,
      serialNumber: ' MOCK-demo-1 ',
    })
    expect(req.serialNumber).toBe('MOCK-demo-1')
  })

  it('단독 전체, 빈 필드, 잘못된 일련번호를 검증한다', () => {
    expect(
      validateMockAlertForm({
        ...DEFAULT_MOCK_ALERT_FORM,
        regionName: '전체',
        disasterType: '',
        message: ' ',
        serialNumber: '218001',
      }),
    ).toEqual({
      regionName: expect.stringContaining('대구광역시 전체'),
      disasterType: expect.any(String),
      message: expect.any(String),
      serialNumber: expect.stringContaining('MOCK-'),
    })
  })

  it('쉼표로 지역을 추가할 때 중복 지역은 넣지 않는다', () => {
    expect(appendRegion('대구광역시 북구', '대구광역시 중구')).toBe(
      '대구광역시 북구, 대구광역시 중구',
    )
    expect(appendRegion('대구광역시 북구', '대구광역시 북구')).toBe(
      '대구광역시 북구',
    )
  })

  it('행동 카드가 있는 7종 재난을 구분한다', () => {
    expect(hasActionCards('지진')).toBe(true)
    expect(hasActionCards('호우')).toBe(true)
    expect(hasActionCards('화재')).toBe(true)
    expect(hasActionCards('폭염')).toBe(true)
    expect(hasActionCards('미세먼지')).toBe(false)
  })
})
