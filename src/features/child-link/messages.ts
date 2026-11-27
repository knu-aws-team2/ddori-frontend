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

/**
 * S-05 가입 완료, 아이 연결 코드 화면 문구(Figma 64:511).
 * 시안의 "코드는 설정에서 다시 볼 수 있어요"는 아직 설정 화면이 없어 사실에 맞는 안내로 바꿨다.
 */
export const signupDoneMessages = {
  heading: '가입 완료',
  heroTitle: '가입을 마쳤어요!',
  heroRegister: '아이 이름과 사는 곳을 넣어 주세요',
  heroCode: '아이 폰에서 아래 코드를 넣으면 연결돼요',
  childNameLabel: '아이 이름',
  childNamePlaceholder: '아이 이름을 입력해 주세요',
  regionLegend: '사는 곳',
  sidoLabel: '시도',
  sidoPlaceholder: '시도 고르기',
  regionLabel: '시군구',
  regionPlaceholder: '시군구 고르기',
  regionsRetry: '다시 불러오기',
  register: '연결 코드 만들기',
  codeLabel: '아이 연결 코드',
  remaining: '남은 시간',
  codeHint: '10분 안에 아이 폰에 넣어 주세요. 한 번 쓰면 다시 쓸 수 없어요.',
  newCode: '새 코드 받기',
  copyCode: '코드 복사',
  codeCopied: '복사했어요',
  codeCopiedStatus: '연결 코드를 복사했어요.',
  copyFailed: '복사하지 못했어요. 숫자를 보고 직접 알려 주세요.',
  home: '홈으로 가기',
} as const

/** 입력칸이나 code 로 따로 안내하지 않는 오류의 문구. */
export function generalErrorMessage(error: unknown): string {
  if (isApiError(error) && error.kind === 'network') return messages.network
  return messages.unknown
}
