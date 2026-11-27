// 평상시 아이 홈(K-01)의 또또 뒤 퍼지는 원 인사는 세션마다 처음 K-01 을 볼 때 한 번만 한다(#109).
// 탭을 오갈 때마다 나오면 금방 거슬리고, 새로고침하거나 다른 계정으로 로그인하면 처음으로 돌아간다.
let greetedToken: string | null | undefined = undefined

export function hasGreetedHome(token: string | null): boolean {
  return greetedToken !== undefined && greetedToken === token
}

export function markHomeGreeted(token: string | null): void {
  greetedToken = token
}

export function resetHomeGreeting(): void {
  greetedToken = undefined
}
