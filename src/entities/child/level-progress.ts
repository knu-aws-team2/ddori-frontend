/**
 * 훈련 포인트로 다음 레벨까지 남은 포인트를 계산한다.
 * 백엔드 TrainingRewardPolicy(30P당 1레벨, LV.1~LV.5+ 칭호)와 같은 규칙을 쓴다.
 */
export const POINTS_PER_LEVEL = 30

const LEVEL_TITLES = [
  '새싹 대원',
  '꼬마 대원',
  '용감한 대원',
  '든든한 대원',
  '안전 지킴이',
] as const

export type LevelProgress = {
  level: number
  currentPoints: number
  pointsPerLevel: number
  remainingPoints: number
  percent: number
  nextLevel: number
  nextLevelTitle: string
  /** LV.5 이후에는 칭호가 계속 안전 지킴이라 레벨만 오른다. */
  changesTitle: boolean
}

export function levelTitleOf(level: number): string {
  const safeLevel = Number.isFinite(level) ? Math.max(1, Math.floor(level)) : 1
  return LEVEL_TITLES[Math.min(safeLevel, LEVEL_TITLES.length) - 1]
}

export function calculateLevelProgress(
  totalPoints: number,
  serverLevel?: number,
): LevelProgress {
  const safePoints = Number.isFinite(totalPoints)
    ? Math.max(0, Math.floor(totalPoints))
    : 0
  const computedLevel = Math.floor(safePoints / POINTS_PER_LEVEL) + 1
  const level =
    serverLevel !== undefined &&
    Number.isFinite(serverLevel) &&
    serverLevel >= 1
      ? Math.floor(serverLevel)
      : computedLevel
  const currentPoints = safePoints % POINTS_PER_LEVEL
  const remainingPoints = POINTS_PER_LEVEL - currentPoints
  const percent = Math.round((currentPoints / POINTS_PER_LEVEL) * 100)
  const nextLevel = level + 1
  const currentTitle = levelTitleOf(level)
  const nextLevelTitle = levelTitleOf(nextLevel)

  return {
    level,
    currentPoints,
    pointsPerLevel: POINTS_PER_LEVEL,
    remainingPoints,
    percent,
    nextLevel,
    nextLevelTitle,
    changesTitle: currentTitle !== nextLevelTitle,
  }
}
