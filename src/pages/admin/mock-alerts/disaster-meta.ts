import type { IconName } from '@/shared/ui/Icon'

export const focusRing =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink'

export const pill =
  'inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-caption font-bold whitespace-nowrap'

export const panel = 'rounded-md border border-border bg-surface'

export const field = {
  base: 'w-full rounded-sm border bg-surface-muted px-3.5 text-body-sm text-ink transition-colors placeholder:text-ink-subtle focus:bg-surface focus:outline-none',
  ok: 'border-border focus:border-ink',
  invalid: 'border-danger focus:border-danger',
}

export type DisasterVisual = {
  icon: IconName
  tone: string
}

const DISASTER_VISUALS: Readonly<Record<string, DisasterVisual>> = {
  지진: { icon: 'earthquake', tone: 'bg-accent-soft text-ink' },
  호우: { icon: 'heavy-rain', tone: 'bg-info-soft text-info' },
  홍수: { icon: 'heavy-rain', tone: 'bg-info-soft text-info' },
  태풍: { icon: 'heavy-rain', tone: 'bg-info-soft text-info' },
  산사태: { icon: 'heavy-rain', tone: 'bg-info-soft text-info' },
  화재: { icon: 'fire', tone: 'bg-danger-subtle text-danger-strong' },
  폭염: { icon: 'sun', tone: 'bg-warning-soft text-ink' },
}

const DEFAULT_VISUAL: DisasterVisual = {
  icon: 'bell',
  tone: 'bg-surface-sunken text-ink-muted',
}

/** 재난 종류에 맞는 Figma 아이콘과 아이콘 상자 색을 돌려준다. */
export function disasterVisual(
  disasterType: string | undefined,
): DisasterVisual {
  const key = disasterType?.trim() ?? ''
  return Object.hasOwn(DISASTER_VISUALS, key)
    ? (DISASTER_VISUALS[key] ?? DEFAULT_VISUAL)
    : DEFAULT_VISUAL
}
