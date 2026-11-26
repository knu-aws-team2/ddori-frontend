// 레슨 만들기와 문제 검수(A-03, A-04) 화면에서 함께 쓰는 클래스.
// 색은 앱 토큰(src/app/styles.css)만 쓴다.

export const focusRing =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink'

/** 작은 꼬리표. 색은 따로 붙인다 */
export const pill =
  'inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-caption font-bold whitespace-nowrap'

const buttonBase = [
  'inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-sm whitespace-nowrap transition-[background-color,opacity,transform]',
  'active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50 disabled:active:translate-y-0',
  focusRing,
].join(' ')

/** 카드 안 버튼(높이 40) */
export const button = {
  outline: `${buttonBase} h-10 border border-border bg-surface px-3.5 text-meta font-medium text-ink enabled:hover:bg-surface-muted`,
  danger: `${buttonBase} h-10 border border-danger-soft bg-surface px-3.5 text-meta font-medium text-danger-strong enabled:hover:bg-danger-subtle`,
  accept: `${buttonBase} h-10 bg-primary px-4 text-meta font-bold text-ink enabled:hover:bg-primary-strong`,
  quiet: `${buttonBase} h-10 border border-border bg-surface-sunken px-4 text-meta font-bold text-ink enabled:hover:bg-surface-idle`,
  preview: `${buttonBase} h-10 border border-info/25 bg-info-soft px-4 text-meta font-bold text-info enabled:hover:bg-info/10`,
  primary: `${buttonBase} h-11 bg-ink px-5 text-body-sm font-bold text-surface enabled:hover:opacity-90`,
}

/** 입력칸. 오류가 있으면 invalid 를 붙인다 */
export const field = {
  base: 'w-full rounded-sm border bg-surface-muted px-3.5 text-body-sm text-ink transition-colors placeholder:text-ink-subtle focus:bg-surface focus:outline-none',
  ok: 'border-border focus:border-ink',
  invalid: 'border-danger focus:border-danger',
}

export const panel = 'rounded-card border border-border bg-surface'
