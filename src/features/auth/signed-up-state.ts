// 가입은 됐지만 자동 로그인을 못 했을 때 보호자 로그인 화면에 넘기는 값.
// URL 이 아니라 history state 로 넘기고, 비밀번호는 넣지 않는다.
type SignedUpState = { signedUpLoginId: string }

export function signedUpLoginState(loginId: string): SignedUpState {
  return { signedUpLoginId: loginId }
}

/** 로그인 화면에서 useLocation().state 를 넘겨 아이디 칸을 미리 채운다. 없으면 null. */
export function readSignedUpLoginId(state: unknown): string | null {
  if (typeof state !== 'object' || state === null) return null
  const value = (state as Record<string, unknown>).signedUpLoginId
  return typeof value === 'string' ? value : null
}
