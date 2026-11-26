import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type {
  ChildBadge,
  LessonCompletion,
  LessonDetail,
  TrainingSection,
} from '@/features/training/types'
import { ApiError, toApiError } from '@/shared/api/api-error'

// 임시 요청 함수. PR #48의 apiClient(openapi-fetch)가 main에 들어오면 그것으로 바꾼다.
// 컴포넌트는 아래 hook만 쓰므로 바꿀 곳은 이 파일뿐이다.
async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response
  try {
    response = await fetch(path, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...init?.headers },
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw error
    }
    throw new ApiError({ kind: 'network' })
  }
  if (!response.ok) {
    let body: unknown
    try {
      body = await response.json()
    } catch {
      body = undefined
    }
    throw toApiError(response.status, body)
  }
  try {
    return (await response.json()) as T
  } catch {
    throw new ApiError({ kind: 'unknown', status: response.status })
  }
}

const BASE = '/api/children/me/training'

/** 학습 queryKey 팩토리. 다른 곳에서 키를 직접 만들지 않는다. */
export const trainingKeys = {
  all: ['training'] as const,
  sections: () => [...trainingKeys.all, 'sections'] as const,
  lesson: (lessonId: number) =>
    [...trainingKeys.all, 'lesson', lessonId] as const,
  badges: () => [...trainingKeys.all, 'badges'] as const,
}

export function useTrainingSections() {
  return useQuery({
    queryKey: trainingKeys.sections(),
    queryFn: () => requestJson<TrainingSection[]>(`${BASE}/sections`),
  })
}

/** 내 배지 목록(BADGE-01, backend #36). 학습 탭 도장과 배지 그림에 쓴다. */
export function useChildBadges() {
  return useQuery({
    queryKey: trainingKeys.badges(),
    queryFn: () => requestJson<ChildBadge[]>('/api/children/me/badges'),
  })
}

export function useLesson(lessonId: number) {
  return useQuery({
    queryKey: trainingKeys.lesson(lessonId),
    queryFn: () => requestJson<LessonDetail>(`${BASE}/lessons/${lessonId}`),
    // 문제 보기 순서가 풀다가 바뀌지 않게, 레슨을 푸는 동안 다시 받지 않는다.
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  })
}

export function useCompleteLesson(lessonId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (wrongQuestionIds: number[]) =>
      requestJson<LessonCompletion>(`${BASE}/lessons/${lessonId}/completion`, {
        method: 'POST',
        body: JSON.stringify({ wrongQuestionIds }),
      }),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: trainingKeys.sections() }),
        queryClient.invalidateQueries({ queryKey: trainingKeys.badges() }),
      ]),
  })
}
