/**
 * 레슨 결과의 "레슨 목록으로"가 레슨 목록(재난 상세)에 넘기는 router state.
 * 방금 찍힌 도장을 쾅 찍는 효과에 쓴다. 이미 끝낸 레슨을 다시 풀었으면 넘기지 않는다.
 */
export type StampState = {
  stampedLessonId: number
  /** 이번 레슨으로 섹션 배지를 받았는지 */
  badgeEarned: boolean
}

export function readStampState(state: unknown): StampState | null {
  if (typeof state !== 'object' || state === null) return null
  const { stampedLessonId, badgeEarned } = state as Partial<StampState>
  if (typeof stampedLessonId !== 'number') return null
  return { stampedLessonId, badgeEarned: badgeEarned === true }
}
