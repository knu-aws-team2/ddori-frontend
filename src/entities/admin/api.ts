import { queryOptions } from '@tanstack/react-query'
import { apiClient, callApi } from '@/shared/api/client'
import type { components } from '@/shared/api/schema'

export type AdminLoginRequest = components['schemas']['LoginRequest']
export type AdminLoginResponse = components['schemas']['LoginResponse']
export type AdminMe = components['schemas']['AdminMeResponse']
export type AdminSection = components['schemas']['AdminSectionResponse']
export type AdminSectionLesson = components['schemas']['AdminSectionLesson']
export type MockDisasterMessageRequest =
  components['schemas']['MockDisasterMessageRequest']
export type MockDisasterMessageResponse =
  components['schemas']['MockDisasterMessageResponse']
export type MockDisasterMessageItem =
  components['schemas']['MockDisasterMessageItemResponse']
export type MockEmergencyStep = MockDisasterMessageRequest['emergencyStep']
export type AdminTopicSuggestion =
  components['schemas']['AdminTopicSuggestionResponse']

export type QuestionCandidateRequest =
  components['schemas']['QuestionCandidateRequest']
export type QuestionCandidateResponse =
  components['schemas']['QuestionCandidateResponse']
export type QuestionCandidate = components['schemas']['QuestionCandidate']
/** 후보 생성에서 빠진 문제 하나(유형과 이유). 위치(index)는 없다. */
export type CandidateRejection = components['schemas']['Rejection']
export type AdminQuestionType = NonNullable<QuestionCandidate['type']>
export type RejectionReason = NonNullable<CandidateRejection['reason']>

export type AdminLessonCreateRequest =
  components['schemas']['AdminLessonCreateRequest']
export type AdminQuestionRequest = components['schemas']['AdminQuestionRequest']
export type AdminLessonResponse = components['schemas']['AdminLessonResponse']

/** 관리자 queryKey 팩토리. 다른 곳에서 키를 직접 만들지 않는다. */
export const adminKeys = {
  all: ['admin'] as const,
  me: () => [...adminKeys.all, 'me'] as const,
  sections: () => [...adminKeys.all, 'training', 'sections'] as const,
  mockAlerts: () => [...adminKeys.all, 'mock-alerts'] as const,
  topicSuggestionsAll: () =>
    [...adminKeys.all, 'training', 'topic-suggestions'] as const,
  topicSuggestions: (sectionId: number) =>
    [...adminKeys.topicSuggestionsAll(), sectionId] as const,
}

export function loginAdmin(
  body: AdminLoginRequest,
  signal: AbortSignal,
): Promise<AdminLoginResponse> {
  return callApi(() =>
    apiClient.POST('/api/auth/admin/login', { body, signal }),
  )
}

export function adminMeQuery() {
  return queryOptions({
    queryKey: adminKeys.me(),
    queryFn: ({ signal }) =>
      callApi(() => apiClient.GET('/api/admin/me', { signal })),
  })
}

export function adminSectionsQuery() {
  return queryOptions({
    queryKey: adminKeys.sections(),
    queryFn: ({ signal }) =>
      callApi(() => apiClient.GET('/api/admin/training/sections', { signal })),
  })
}

export function adminMockAlertsQuery() {
  return queryOptions({
    queryKey: adminKeys.mockAlerts(),
    queryFn: ({ signal }) =>
      callApi(() => apiClient.GET('/api/mock/disaster-messages', { signal })),
  })
}

export function sendMockDisasterMessage(
  body: MockDisasterMessageRequest,
): Promise<MockDisasterMessageResponse> {
  return callApi(() => apiClient.POST('/api/mock/disaster-messages', { body }))
}

export function adminTopicSuggestionsQuery(sectionId: number) {
  return queryOptions({
    queryKey: adminKeys.topicSuggestions(sectionId),
    queryFn: ({ signal }) =>
      callApi(() =>
        apiClient.GET(
          '/api/admin/training/sections/{sectionId}/topic-suggestions',
          { params: { path: { sectionId } }, signal },
        ),
      ),
  })
}

/** 문제 후보 만들기. 아무것도 저장하지 않고, 15초에서 20초쯤 걸린다. */
export function generateQuestionCandidates(
  body: QuestionCandidateRequest,
  signal: AbortSignal,
): Promise<QuestionCandidateResponse> {
  return callApi(() =>
    apiClient.POST('/api/admin/training/question-candidates', {
      body,
      signal,
    }),
  )
}

/** 검수한 레슨과 문제 4개를 한 번에 저장한다. */
export function createAdminLesson(
  body: AdminLessonCreateRequest,
): Promise<AdminLessonResponse> {
  return callApi(() => apiClient.POST('/api/admin/training/lessons', { body }))
}
