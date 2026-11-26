// 보호자 설정(P-06, Figma 54:856) 문구. 중간점과 em-dash 는 쓰지 않는다.
// 연결 코드 안내(재발급 성공, 만료, 오류)는 features/child-link/messages.ts 를 그대로 쓴다.
export const settingsMessages = {
  pageTitle: '설정',

  childrenHeading: '연결된 아이',
  childrenCount: (count: number) => `${count}명이 연결되어 있어요`,
  childrenLoading: '아이 목록을 불러오는 중이에요.',
  childrenError: '아이 목록을 불러오지 못했어요.',
  childrenOffline: '인터넷에 연결되어 있지 않아 아이 목록을 불러오지 못했어요.',
  childrenRetry: '아이 목록 다시 불러오기',
  childrenEmpty: '아직 연결된 아이가 없어요.',
  registerChild: '아이 등록하기',
  regionMissing: '지역을 아직 고르지 않았어요',

  newLinkCode: '새 연결 코드 받기',
  newLinkCodePending: '연결 코드 받는 중',
  linkCodeHint: '새 코드를 받으면 전에 받은 코드는 바로 못 써요.',
  linkCodeLabel: '연결 코드',
  linkCodeRemaining: (remaining: string) => `${remaining} 남았어요`,

  badgesHeading: '배지 현황',
  badgesDescription: '아이가 훈련을 마치면 배지를 받아요',
  badgesCount: (earned: number, total: number) =>
    `배지 ${total}개 중 ${earned}개를 받았어요`,
  badgesLoading: '배지를 불러오는 중이에요.',
  badgesError: '배지를 불러오지 못했어요.',
  badgesOffline: '인터넷에 연결되어 있지 않아 배지를 불러오지 못했어요.',
  badgesRetry: (childName: string) => `${childName} 배지 다시 불러오기`,
  badgeEarned: '받음',
  badgeNotEarned: '아직',

  accountHeading: '내 계정',
  accountLoading: '내 정보를 불러오는 중이에요.',
  accountError: '내 정보를 불러오지 못했어요.',
  accountLoginId: (loginId: string) => `아이디 ${loginId}`,

  under14: '만 14세 미만 아동은 보호자 가입 후 아이 계정을 연결해요.',
  logout: '로그아웃',
} as const
