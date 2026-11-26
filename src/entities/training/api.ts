import { queryOptions } from '@tanstack/react-query'
import { apiClient, callApi } from '@/shared/api/client'
import type { components } from '@/shared/api/schema'

export type LessonStatus = NonNullable<
  components['schemas']['TrainingLessonSummaryResponse']['status']
>
export type QuestionType = NonNullable<
  components['schemas']['TrainingQuestionResponse']['type']
>

export type LessonSummary =
  components['schemas']['TrainingLessonSummaryResponse']
export type TrainingSection = components['schemas']['TrainingSectionResponse']
export type Question = components['schemas']['TrainingQuestionResponse']
export type LessonDetail = components['schemas']['TrainingLessonDetailResponse']
export type LessonCompletionRequest =
  components['schemas']['CompleteLessonRequest']

export type EarnedBadge = Omit<
  components['schemas']['EarnedBadgeResponse'],
  'sectionId'
> & {
  sectionId?: number | null
}

/**
 * 레슨 완료 응답(backend CompleteLessonResponse).
 * 명세 타입에는 null 이 없지만 마지막 레슨이면 nextLessonId 가 null, 새 배지가 없으면 newBadge 가 null 이다.
 */
export type LessonCompletion = Omit<
  components['schemas']['CompleteLessonResponse'],
  'nextLessonId' | 'newBadge'
> & {
  nextLessonId?: number | null
  newBadge?: EarnedBadge | null
}

/** 학습 queryKey 팩토리. 다른 곳에서 키를 직접 만들지 않는다. */
export const trainingKeys = {
  all: ['training'] as const,
  sections: () => [...trainingKeys.all, 'sections'] as const,
  lesson: (lessonId: number) =>
    [...trainingKeys.all, 'lesson', lessonId] as const,
}

export function fetchTrainingSections(
  signal?: AbortSignal,
): Promise<TrainingSection[]> {
  return callApi(() =>
    apiClient.GET('/api/children/me/training/sections', { signal }),
  )
}

export function fetchLesson(
  lessonId: number,
  signal?: AbortSignal,
): Promise<LessonDetail> {
  return callApi(() =>
    apiClient.GET('/api/children/me/training/lessons/{lessonId}', {
      params: { path: { lessonId } },
      signal,
    }),
  )
}

export function completeLesson(
  lessonId: number,
  body: LessonCompletionRequest,
  signal?: AbortSignal,
): Promise<LessonCompletion> {
  return callApi(() =>
    apiClient.POST('/api/children/me/training/lessons/{lessonId}/completion', {
      params: { path: { lessonId } },
      body,
      signal,
    }),
  )
}

/** 아이 토큰. 섹션과 레슨 목록(완료, 진행 가능, 잠김, 새 레슨 여부)을 조회한다(TRAIN-01). */
export function trainingSectionsQuery() {
  return queryOptions({
    queryKey: trainingKeys.sections(),
    queryFn: ({ signal }) => fetchTrainingSections(signal),
  })
}

/** 아이 토큰. 레슨 문제 목록을 조회한다(TRAIN-02). 잠긴 레슨은 403, 없는 레슨은 404 다. */
export function lessonQuery(lessonId: number) {
  return queryOptions({
    queryKey: trainingKeys.lesson(lessonId),
    queryFn: ({ signal }) => fetchLesson(lessonId, signal),
    // 문제 보기 순서가 풀다가 바뀌지 않게, 레슨을 푸는 동안 다시 받지 않는다.
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  })
}
