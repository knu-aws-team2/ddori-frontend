// 로그인, 가입 오류 문구. 화면 이슈에서 Figma 문구가 정해지면 여기서 바꾼다.
export const messages = {
  invalidCredentials: '아이디 또는 비밀번호가 맞지 않아요.',
  duplicateLoginId: '이미 사용 중인 아이디예요.',
  network: '인터넷 연결을 확인하고 다시 시도해 주세요.',
  unknown: '문제가 생겼어요. 잠시 뒤 다시 시도해 주세요.',
  invalidInput: '입력한 내용을 확인해 주세요.',
} as const

/** S-02, S-03 로그인 화면 문구(Figma 62:465, 62:500). */
export const loginScreenMessages = {
  title: '다시 만나서 반가워요!',
  back: '뒤로 가기',
  roleLabel: '역할',
  notice: '만 14세 미만 아동은 보호자 가입 후 아이 계정을 연결해요.',
  guardian: {
    heading: '보호자 로그인',
    subtitle: '로그인하고 아이를 지켜봐요',
    // Figma 는 "이메일"이지만 backend loginId 는 영문 소문자와 숫자 4~20자다.
    loginIdLabel: '아이디',
    loginIdPlaceholder: '아이디를 입력해 주세요',
    passwordLabel: '비밀번호',
    passwordPlaceholder: '비밀번호를 입력해 주세요',
    submit: '로그인',
    signup: '회원가입',
  },
  child: {
    heading: '아이 로그인',
    subtitle: '보호자에게 받은 코드로 연결해요',
    codeLabel: '연결 코드',
    codeHint: '보호자 앱 설정에서 받은 코드 6자리를 넣어요',
    submit: '연결하기',
  },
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
