// 아이 재난 알림(K-01~K-04) 문구. 초등 저학년이 읽을 수 있게 짧고 쉬운 말로 쓴다.
// 화면 이슈(#20, #21)에서 Figma 문구가 정해지면 여기서 바꾼다.
export const alertMessages = {
  loading: '알림을 불러오는 중이에요.',
  error: '알림을 못 불러왔어요.',
  offline: '인터넷이 안 돼서 알림을 못 불러왔어요.',
  staleError: '새 알림을 못 불러왔어요. 전에 받은 알림을 보여 줘요.',
  staleOffline: '인터넷이 안 돼요. 전에 받은 알림을 보여 줘요.',
  retry: '다시 불러오기',

  converting: '더 쉬운 말로 바꾸고 있어요. 지금 문장을 먼저 읽어요.',
  convertingGaveUp:
    '더 쉬운 말은 아직 준비 중이에요. 조금 뒤에 다시 열어 보세요.',
  converted: '더 쉬운 말로 바뀌었어요.',

  voiceListen: '소리로 듣기',
  voiceReplay: '다시 듣기',
  voicePlaying: '읽고 있어요',
  voicePreparing: '소리를 준비하고 있어요',

  replySafe: '괜찮아요',
  replyHelp: '도와줘요',
  emergencyTip: '많이 위험하면 옆에 있는 어른에게 말하고 119에 전화해요.',
  replySavedSafe: '괜찮아요 응답을 저장했어요.',
  replySavedHelp: '도와줘요 응답을 저장했어요.',
  replySending: '보내는 중이에요.',
  replySlow: '아직 보내는 중이에요. 급하면 옆에 있는 어른에게 바로 말해요.',
  replyLocating: '내 위치를 보내고 있어요.',
  replyFailed: '아직 못 보냈어요.',
  replyFailedGeneral: '다시 보내 볼까요?',
  replyFailedOffline: '인터넷이 안 돼요. 옆에 있는 어른에게 바로 말해요.',
  replyFailedTimeout: '답이 오지 않아요. 옆에 있는 어른에게도 말해요.',
  replyNotFound:
    '이 알림에는 이제 대답할 수 없어요. 옆에 있는 어른에게 바로 말해요.',
  replyRetry: '다시 보내기',
  locationNotSent:
    '도와줘요 응답은 저장했어요. 내 위치는 못 보냈어요. 어디 있는지 어른에게 말해요.',
  locationRetry: '위치 다시 보내기',

  // K-02~K-04 화면(#21). 보호자와의 관계(엄마, 아빠)는 API 에 없어서 "보호자"로 쓴다.
  originalHeading: '원래 문자',
  alertFallbackTitle: '알림이 왔어요!',
  followHeading: '따라 해요',
  followAllDone: '다 따라 했어요. 잘했어요!',
  /** 지금 카드를 눌러야 다음 카드가 나온다는 안내(#157) */
  followHint: '했으면 카드를 눌러요.',
  /** 아직 나오지 않은 행동 카드 수(#157). 한 번에 한 단계씩 보여 준다 */
  followRemaining: (count: number) => `뒤에 ${count}개 더 있어요.`,
  helpSent: '보호자에게 알렸어요!\n조금만 기다려요!',
  helpLocating: '보호자에게 알렸어요!\n내 위치를 보내고 있어요.',
  nowSafe: '이제 괜찮아요',
  safeTitle: '잘했어요!\n보호자에게 전달됐어요',
  safeDoneConfirm: '다 봤어요',
  sheltersHeading: '가까운 대피소',
  sheltersLoading: '대피소를 찾고 있어요.',
  sheltersEmpty: '우리 동네 대피소를 아직 못 찾았어요.',
  sheltersError: '대피소를 못 불러왔어요.',
  sheltersOffline: '인터넷이 안 돼서 대피소를 못 불러왔어요.',
  sheltersRetry: '대피소 다시 불러오기',
  // 위치 버튼과 안내는 K-08 대피소 탭과 같은 말을 쓴다.
  sheltersLocate: '내 위치로 찾기',
  sheltersLocating: '위치 찾는 중...',
  sheltersNearest: '가까운 순',
  sheltersLocationDenied:
    '위치 권한이 꺼져 있어요. 설정에서 켜면 가까운 순으로 볼 수 있어요.',
  sheltersLocationUnavailable: '지금은 위치를 찾지 못했어요. 다시 눌러 보세요.',

  termsHeading: '어려운 말 풀이',
  termsToggle: '어려운 말 뜻',
  original: '재난문자 원문 보기',
  notOfficial:
    '이 화면은 공식 재난문자를 대신하지 않아요. 휴대폰에 온 재난문자와 어른의 안내를 꼭 따라요.',
  unknownTime: '받은 시각을 몰라요',
} as const
