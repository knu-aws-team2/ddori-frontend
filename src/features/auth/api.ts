import { apiClient, callApi } from '@/shared/api/client'
import type { components } from '@/shared/api/schema'

export type GuardianLoginRequest = components['schemas']['LoginRequest']
export type GuardianSignupRequest = components['schemas']['SignupRequest']
export type GuardianSignupResponse = components['schemas']['SignupResponse']
export type ChildLoginRequest = components['schemas']['ChildLoginRequest']
export type LoginResponse = components['schemas']['LoginResponse']

/** 연결 코드로 아이 로그인. 코드는 10분 동안 한 번만 쓸 수 있다. */
export function loginChild(body: ChildLoginRequest): Promise<LoginResponse> {
  return callApi(() => apiClient.POST('/api/auth/child/login', { body }))
}

export function loginGuardian(
  body: GuardianLoginRequest,
): Promise<LoginResponse> {
  return callApi(() => apiClient.POST('/api/auth/guardian/login', { body }))
}

export function signupGuardian(
  body: GuardianSignupRequest,
): Promise<GuardianSignupResponse> {
  return callApi(() => apiClient.POST('/api/auth/guardian/signup', { body }))
}
