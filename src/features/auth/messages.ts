// 로그인, 가입 오류 문구. 화면 이슈에서 Figma 문구가 정해지면 여기서 바꾼다.
export const messages = {
  invalidCredentials: '아이디 또는 비밀번호가 맞지 않아요.',
  duplicateLoginId: '이미 사용 중인 아이디예요.',
  network: '인터넷 연결을 확인하고 다시 시도해 주세요.',
  unknown: '문제가 생겼어요. 잠시 뒤 다시 시도해 주세요.',
  invalidInput: '입력한 내용을 확인해 주세요.',
} as const

/** 아이 로그인 문구. 초등 저학년이 읽을 수 있게 쉽고 짧게 쓴다. */
export const childLoginMessages = {
  incomplete: '숫자 6개를 모두 넣어 주세요.',
  invalidLinkCode:
    '코드가 틀렸거나 시간이 지났어요. 어른에게 새 코드를 받아요.',
  invalidInput: '숫자 6개를 다시 넣어 주세요.',
  network: '인터넷이 안 돼요. 연결을 확인하고 다시 눌러 주세요.',
  unknown: '잠깐 문제가 생겼어요. 조금 뒤에 다시 해 봐요.',
} as const
