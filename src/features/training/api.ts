import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { badgeKeys, useChildBadges } from '@/entities/badge/api'
import { childKeys } from '@/entities/child/api'
import {
  completeLesson,
  lessonQuery,
  trainingKeys,
  trainingSectionsQuery,
} from '@/entities/training/api'

export { badgeKeys, trainingKeys, useChildBadges }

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
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: trainingKeys.sections() }),
        queryClient.invalidateQueries({ queryKey: badgeKeys.childList() }),
        queryClient.invalidateQueries({ queryKey: childKeys.me() }),
      ]),
  })
}
