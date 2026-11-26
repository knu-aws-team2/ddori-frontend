import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  adminKeys,
  adminMeQuery,
  adminSectionsQuery,
  adminTopicSuggestionsQuery,
  createAdminLesson,
  generateQuestionCandidates,
  type AdminLessonCreateRequest,
  type QuestionCandidateRequest,
} from '@/entities/admin/api'

export function useAdminMe() {
  return useQuery(adminMeQuery())
}

export function useAdminSections() {
  return useQuery(adminSectionsQuery())
}

/** 섹션별 추천 주제. sectionId 가 없으면 부르지 않는다. */
export function useTopicSuggestions(sectionId: number | null) {
  return useQuery({
    ...adminTopicSuggestionsQuery(sectionId ?? 0),
    enabled: sectionId !== null,
  })
}

/**
 * 문제 후보 만들기. 서버는 아무것도 저장하지 않는다.
 * 요청 값(주제)은 화면 상태에 있으므로 mutation 캐시에 남기지 않는다.
 */
export function useGenerateCandidates() {
  return useMutation({
    mutationFn: ({
      body,
      signal,
    }: {
      body: QuestionCandidateRequest
      signal: AbortSignal
    }) => generateQuestionCandidates(body, signal),
    gcTime: 0,
  })
}

/** 레슨 저장. 성공하면 섹션 목록과 추천 주제(사용됨 표시)를 다시 불러온다. */
export function useCreateLesson() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: AdminLessonCreateRequest) => createAdminLesson(body),
    gcTime: 0,
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: adminKeys.sections() }),
        queryClient.invalidateQueries({
          queryKey: adminKeys.topicSuggestionsAll(),
        }),
      ]),
  })
}
