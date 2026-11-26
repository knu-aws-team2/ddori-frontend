/**
 * 레슨을 저장한 뒤 목록 화면(/admin)으로 넘기는 결과. 목록 화면이 위에 안내로 보여 준다.
 * 라우터 state 로 넘기므로 모양을 확인하고 읽는다.
 */
export type SavedLessonNotice = {
  sectionTitle: string
  title: string
  step: number | null
}

export function savedLessonState(notice: SavedLessonNotice) {
  return { savedLesson: notice }
}

export function readSavedLesson(state: unknown): SavedLessonNotice | null {
  if (typeof state !== 'object' || state === null) return null
  const value = (state as { savedLesson?: unknown }).savedLesson
  if (typeof value !== 'object' || value === null) return null
  const { sectionTitle, title, step } = value as Record<string, unknown>
  if (typeof sectionTitle !== 'string' || typeof title !== 'string') return null
  return {
    sectionTitle,
    title,
    step: typeof step === 'number' ? step : null,
  }
}
