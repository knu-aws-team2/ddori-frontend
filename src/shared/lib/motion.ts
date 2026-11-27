/**
 * JS 로 움직임 순서를 정할 때(숫자 세기, 차례로 보여 주기) 움직여도 되는지.
 * 움직임을 줄이는 설정이거나 알 수 없으면(테스트 환경 등) false 라서 처음부터 끝 상태를 보여 준다.
 * CSS 애니메이션은 이 함수 대신 motion-reduce:animate-none 으로 끈다.
 */
export function canAnimate(): boolean {
  if (typeof window.matchMedia !== 'function') return false
  return !window.matchMedia('(prefers-reduced-motion: reduce)').matches
}
