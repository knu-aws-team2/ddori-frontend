import type {
  MockDisasterMessageRequest,
  MockEmergencyStep,
} from '@/entities/admin/api'

export type MockAlertFormValues = {
  regionName: string
  emergencyStep: MockEmergencyStep
  disasterType: string
  message: string
  serialNumber: string
}

export type MockAlertField = keyof MockAlertFormValues
export type MockAlertFieldErrors = Partial<Record<MockAlertField, string>>

export type MockAlertPreset = {
  id: string
  label: string
  values: MockAlertFormValues
}

export const EMERGENCY_STEPS: readonly {
  value: MockEmergencyStep
  label: string
  description: string
}[] = [
  {
    value: '위급재난',
    label: '위급재난',
    description: '생명 위협 수준의 즉시 대피',
  },
  {
    value: '긴급재난',
    label: '긴급재난',
    description: '지진, 화재 등 빠른 행동 필요',
  },
  {
    value: '안전안내',
    label: '안전안내',
    description: '호우, 폭염 등 주의 안내',
  },
]

export const ACTION_CARD_DISASTER_TYPES = new Set([
  '지진',
  '호우',
  '홍수',
  '태풍',
  '산사태',
  '화재',
  '폭염',
])

export const COMMON_DISASTER_TYPES = [
  '지진',
  '호우',
  '홍수',
  '태풍',
  '산사태',
  '화재',
  '폭염',
  '미세먼지',
] as const

export const MOCK_ALERT_PRESETS: readonly MockAlertPreset[] = [
  {
    id: 'earthquake',
    label: '지진 긴급재난',
    values: {
      regionName: '대구광역시 북구',
      emergencyStep: '긴급재난',
      disasterType: '지진',
      message:
        '[시연] 오늘 10:12 대구 북구 북쪽 4km 지역 규모 3.5 지진 발생. 낙하물로부터 몸 보호에 유의 바랍니다.',
      serialNumber: '',
    },
  },
  {
    id: 'rain',
    label: '호우 안전안내',
    values: {
      regionName: '대구광역시 북구',
      emergencyStep: '안전안내',
      disasterType: '호우',
      message:
        '[시연] 오늘 15시 대구 북구 호우경보 발효. 하천변 산책로 이용을 자제하고 안전에 유의 바랍니다.',
      serialNumber: '',
    },
  },
  {
    id: 'fire',
    label: '화재 긴급재난',
    values: {
      regionName: '대구광역시 북구',
      emergencyStep: '긴급재난',
      disasterType: '화재',
      message:
        '[시연] 대구 북구 일대 건물 화재 발생. 연기가 들어오지 않게 창문을 닫고 안전한 곳으로 대피 바랍니다.',
      serialNumber: '',
    },
  },
  {
    id: 'heat',
    label: '폭염 안전안내',
    values: {
      regionName: '대구광역시 북구',
      emergencyStep: '안전안내',
      disasterType: '폭염',
      message:
        '[시연] 대구 북구 폭염경보 발효 중. 낮 시간대 야외활동을 자제하고 물을 충분히 마시기 바랍니다.',
      serialNumber: '',
    },
  },
  {
    id: 'dust',
    label: '미세먼지 (카드 없음)',
    values: {
      regionName: '대구광역시 전체',
      emergencyStep: '안전안내',
      disasterType: '미세먼지',
      message:
        '[시연] 대구 지역 미세먼지 농도가 매우 높습니다. 외출을 줄이고 마스크를 착용해 주세요.',
      serialNumber: '',
    },
  },
]

export const DEFAULT_MOCK_ALERT_FORM: MockAlertFormValues =
  MOCK_ALERT_PRESETS[0].values

const SERIAL_PATTERN = /^MOCK-\S+$/
const MAX_DISASTER_TYPE_LENGTH = 30
const MAX_SERIAL_LENGTH = 50

export function hasActionCards(disasterType: string): boolean {
  return ACTION_CARD_DISASTER_TYPES.has(disasterType.trim())
}

/** backend MockDisasterMessageRequest 검증 규칙과 맞춘다. */
export function validateMockAlertForm(
  values: MockAlertFormValues,
): MockAlertFieldErrors {
  const errors: MockAlertFieldErrors = {}
  const regionName = values.regionName.trim()
  const disasterType = values.disasterType.trim()
  const message = values.message.trim()
  const serialNumber = values.serialNumber.trim()

  if (!regionName) {
    errors.regionName = '수신 지역을 입력하거나 선택해 주세요.'
  } else if (regionName === '전체') {
    errors.regionName =
      '단독 "전체"는 매칭되지 않아요. 예: 대구광역시 전체처럼 시도를 붙여 주세요.'
  }

  if (!disasterType) {
    errors.disasterType = '재난 종류를 입력해 주세요.'
  } else if (disasterType.length > MAX_DISASTER_TYPE_LENGTH) {
    errors.disasterType = `재난 종류는 ${MAX_DISASTER_TYPE_LENGTH}자 이하로 입력해 주세요.`
  }

  if (!message) {
    errors.message = '재난문자 내용을 입력해 주세요.'
  }

  if (serialNumber) {
    if (serialNumber.length > MAX_SERIAL_LENGTH) {
      errors.serialNumber = `일련번호는 ${MAX_SERIAL_LENGTH}자 이하로 입력해 주세요.`
    } else if (!SERIAL_PATTERN.test(serialNumber)) {
      errors.serialNumber =
        '일련번호는 MOCK-으로 시작하고 공백 없이 입력해 주세요.'
    }
  }

  return errors
}

/** 빈 일련번호는 서버가 자동 발급하도록 필드에서 뺀다. */
export function toMockAlertRequest(
  values: MockAlertFormValues,
): MockDisasterMessageRequest {
  const serialNumber = values.serialNumber.trim()
  return {
    regionName: values.regionName.trim(),
    emergencyStep: values.emergencyStep,
    disasterType: values.disasterType.trim(),
    message: values.message.trim(),
    ...(serialNumber ? { serialNumber } : {}),
  }
}

/** 기존 수신 지역 문자열에 중복 없이 새 지역을 덧붙인다. */
export function appendRegion(current: string, nextRegion: string): string {
  const cleaned = nextRegion.trim()
  if (!cleaned) return current
  const parts = current
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
  if (parts.includes(cleaned)) return parts.join(', ')
  return [...parts, cleaned].join(', ')
}
