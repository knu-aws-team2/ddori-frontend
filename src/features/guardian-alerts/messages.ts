// 보호자 현황(P-01~P-04) 문구. 중간점과 em-dash 는 쓰지 않는다.
// 화면 이슈(#26)에서 Figma 문구가 정해지면 여기서 바꾼다. 문구를 고르는 규칙은 status-text.ts 에 있다.
export const guardianAlertMessages = {
  cardIdle: '아이에게 온 재난문자가 없어요',
  cardIdleBody: '재난문자가 오면 아이 상태를 바로 알려 드려요.',
  cardHelp: (names: string) => `${names} 도와줘요!`,
  cardHelpBody: '도와줘요 응답이 왔어요. 아래에서 위치를 확인해 주세요.',
  // 긴급 카드 설명. 제목("김아이 도와줘요!")과 겹치지 않게 할 일만 쓴다
  heroHelpBody: '아이 위치를 확인해 주세요.',
  cardSafe: (names: string) => `${names} 안전해요!`,
  cardSafeBody: '괜찮아요 응답이 왔어요.',
  cardWaiting: '재난문자를 받았어요',
  cardWaitingBody: (count: number) =>
    `응답을 기다리는 아이가 ${count}명 있어요.`,
  allChildren: '모두',

  stateHelp: '도와줘요',
  stateSafe: '괜찮아요',
  stateWaiting: '응답 기다리는 중',
  stateNoResponse: '응답 없음',
  stateNoResponseReminded: (count: number) => `응답 없음, 재알림 ${count}번`,

  alertReceived: (label: string) => `${label} 재난문자를 아이가 받았어요`,
  replySafe: (name: string) => `${name}에게서 괜찮아요 응답이 왔어요.`,
  replyHelp: (name: string) => `${name}에게서 도와줘요 응답이 왔어요.`,
  noResponse: (name: string) => `${name}에게서 아직 응답이 없어요.`,
  noResponseReminded: (name: string, count: number) =>
    `${name}에게서 아직 응답이 없어요. 재알림 ${count}번째예요.`,
  unknownTime: '받은 시각을 몰라요',

  locationHeading: (name: string) => `${name} 위치`,
  locationCoordinates: '위치 좌표',
  locationReceived: '위치를 받았어요',
  locationReceivedWithAccuracy: (meters: number) =>
    `위치를 받았어요(오차 약 ${meters}m)`,
  locationMissing:
    '위치를 못 받았어요. 아이에게 전화해 어디 있는지 물어봐 주세요.',
  locationReceivedAt: (time: string) => `${time}에 받았어요`,

  loading: '아이 상태를 불러오는 중이에요.',
  error: '아이 상태를 불러오지 못했어요.',
  offline: '인터넷에 연결되어 있지 않아 아이 상태를 불러오지 못했어요.',
  staleError: '아이 상태를 새로 불러오지 못했어요. 마지막으로 불러온 상태예요.',
  staleOffline: '인터넷에 연결되어 있지 않아요. 마지막으로 불러온 상태예요.',
  retry: '아이 상태 다시 불러오기',

  connecting: '실시간 연결 중이에요.',
  reconnecting: '연결이 끊겨 다시 연결하는 중이에요.',
  reconnectingOffline:
    '인터넷에 연결되어 있지 않아요. 연결되면 아이 상태를 다시 받아요.',
  stopped: '아이 상태를 실시간으로 받지 못하고 있어요.',

  // 화면(#26) Figma 문구. P-01 대기 카드는 Figma 43:206, 응답대기 설명은 54:555 를 따른다.
  heroIdle: '안녕! 나는 안전친구 리리야',
  heroIdleBody: '재난문자가 오면 알려 드려요!',
  heroWaitingReminded: (count: number) => `응답 기다리는 중, 재알림 ${count}회`,
  confirmSafe: '확인했어요',
  recordsHeading: '최근 기록',
  childrenHeading: '아이별 상태',
  guardianBadge: (childName: string) => `${childName} 보호자`,
  guardianFallback: '보호자',

  // 기록(P-05, Figma 54:787, 54:851). 시안의 제목은 중간점을 쓰지 않는 규칙이라 쉼표로 바꾼다.
  historyHeading: '알림, 응답 기록',
  historyEmpty: '기록이 없어요',
  historyLoading: '기록을 불러오는 중이에요.',
  historyError: '기록을 불러오지 못했어요.',
  historyOffline: '인터넷에 연결되어 있지 않아 기록을 불러오지 못했어요.',
  historyStaleError:
    '기록을 새로 불러오지 못했어요. 마지막으로 불러온 기록이에요.',
  historyStaleOffline:
    '인터넷에 연결되어 있지 않아요. 마지막으로 불러온 기록이에요.',
  historyRetry: '기록 다시 불러오기',
} as const
