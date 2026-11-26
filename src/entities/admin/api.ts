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

export const adminKeys = {
  all: ['admin'] as const,
  me: () => [...adminKeys.all, 'me'] as const,
  sections: () => [...adminKeys.all, 'training', 'sections'] as const,
  mockAlerts: () => [...adminKeys.all, 'mock-alerts'] as const,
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
