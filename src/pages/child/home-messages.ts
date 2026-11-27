/** K-01 아이 메인(평상시) 문구. 아이가 읽는 화면이라 쉬운 말과 짧은 문장으로 쓴다. */
export const childHomeMessages = {
  heroTitle: '안녕! 나는 안전친구 또또야',
  heroDescription: '재난문자가 오면 쉬운 말로 알려 줄게!',

  badgesHeading: '내 배지',
  /** 화면에는 "2 / 5" 로 보이고, 스크린 리더는 이 문장을 읽는다. */
  badgesCount: (earned: number, total: number) =>
    `${total}개 중에 ${earned}개 받았어요`,
  badgeEarned: '받음',
  badgeNotEarned: '아직 못 받음',
  badgesLoading: '배지를 불러오고 있어요.',
  badgesEmpty: '아직 배지가 없어요. 학습을 하면 받을 수 있어요.',
  badgesError: '배지를 못 불러왔어요.',
  badgesOffline: '인터넷이 안 돼서 배지를 못 불러왔어요.',
  badgesRetry: '배지 다시 불러오기',

  levelBubbleLabel: (
    badge: string,
    remaining: number,
    current: number,
    total: number,
  ) => `${badge}, 다음 레벨까지 ${remaining}포인트 남음 (${current}/${total})`,
  levelPopoverLabel: '다음 레벨 안내',
  levelProgressBarLabel: '레벨 포인트 진행률',
  levelRemaining: (remaining: number) => `다음 레벨까지 ${remaining}P 남았어요`,
  levelNextTitle: (level: number, title: string) =>
    `다음 칭호 LV.${level} ${title}`,
  levelNextLevel: (level: number, title: string) =>
    `다음 레벨 LV.${level} ${title}`,
} as const
