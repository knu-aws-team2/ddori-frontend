import { isApiError } from '@/shared/api/api-error'

// 아이 등록, 연결 코드 문구. 화면 이슈에서 Figma 문구가 정해지면 여기서 바꾼다.
export const messages = {
  network: '인터넷 연결을 확인하고 다시 시도해 주세요.',
  unknown: '문제가 생겼어요. 잠시 뒤 다시 시도해 주세요.',
  invalidInput: '입력한 내용을 확인해 주세요.',
  noLinkCode: '연결 코드를 받지 못했어요. 새 코드를 받아 주세요.',
  registeredWithoutId:
    '아이를 등록했지만 연결 코드를 보여 주지 못했어요. 보호자 홈의 아이 목록에서 새 코드를 받아 주세요.',
  childNotFound: '이 아이를 찾을 수 없어요. 아이 목록을 다시 확인해 주세요.',
  reissued: '새 연결 코드를 받았어요. 이전 코드는 이제 쓸 수 없어요.',
  expired: '연결 코드가 만료됐어요. 새 코드를 받아 주세요.',
  regionsLoading: '지역 목록을 불러오는 중이에요.',
  regionsEmpty: '고를 수 있는 지역이 없어요. 잠시 뒤 다시 불러와 주세요.',
  regionsError: '지역 목록을 불러오지 못했어요.',
  regionsOffline: '인터넷에 연결되어 있지 않아 지역 목록을 불러오지 못했어요.',
} as const

/** 입력칸이나 code 로 따로 안내하지 않는 오류의 문구. */
export function generalErrorMessage(error: unknown): string {
  if (isApiError(error) && error.kind === 'network') return messages.network
  return messages.unknown
}
