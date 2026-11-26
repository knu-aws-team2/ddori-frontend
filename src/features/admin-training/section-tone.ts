/** 관리자 화면 섹션 아이콘 상자 색. 섹션 code 별로 아이 학습 탭과 같은 계열을 쓴다. */
const ICON_SURFACE: Record<string, string> = {
  EARTHQUAKE: 'bg-accent-soft text-ink',
  WATER: 'bg-info-soft text-info',
  FIRE: 'bg-danger-subtle text-danger-strong',
  HEAT: 'bg-warning-soft text-ink',
}

export function sectionIconTone(code: string | undefined): string {
  return ICON_SURFACE[code ?? ''] ?? 'bg-surface-sunken text-ink'
}
