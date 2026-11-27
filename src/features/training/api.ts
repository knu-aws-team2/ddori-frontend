import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { badgeKeys } from '@/entities/badge/api'
import { childKeys } from '@/entities/child/api'
import {
  completeLesson,
  type LessonDetail,
  lessonQuery,
  trainingKeys,
  trainingSectionsQuery,
} from '@/entities/training/api'

export function useTrainingSections() {
  return useQuery(trainingSectionsQuery())
}

export function useLesson(lessonId: number) {
  return useQuery(lessonQuery(lessonId))
}

export function useCompleteLesson(lessonId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (wrongQuestionIds: number[]) =>
      completeLesson(lessonId, { wrongQuestionIds }),
    onSuccess: () => {
      // 레슨 상세는 푸는 동안 다시 받지 않게(staleTime Infinity) 캐시에 남는다. 바로 다시 들어오면
      // 예전 상태(AVAILABLE) 그대로라 인트로가 또 나오므로(#153), 완료한 것으로 고쳐 둔다.
      queryClient.setQueryData<LessonDetail>(
        trainingKeys.lesson(lessonId),
        (lesson) => lesson && { ...lesson, status: 'COMPLETED' },
      )
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: trainingKeys.sections() }),
        queryClient.invalidateQueries({ queryKey: badgeKeys.childList() }),
        queryClient.invalidateQueries({ queryKey: childKeys.me() }),
      ])
    },
  })
}
