// 재난 종류(disasterType)별 아이콘. Figma 아이콘(icon/*)을 붙이기 전까지 이모지로 둔다.
// 이모지는 화면에 보이기만 하고 읽기 프로그램에서는 숨긴다(aria-hidden).
const ICONS: Readonly<Record<string, string>> = {
  지진: '🏚',
  호우: '🌧',
  홍수: '🌊',
  태풍: '🌀',
  산사태: '⛰',
  화재: '🔥',
  산불: '🔥',
  폭염: '☀',
  한파: '🥶',
  대설: '❄',
}

const UNKNOWN_ICON = '⚠'
const UNKNOWN_LABEL = '재난'

/** 모르는 종류나 빈 값이어도 안전하게 기본 아이콘과 이름을 돌려준다. */
export function disasterTypeOf(type: string | null | undefined): {
  icon: string
  label: string
} {
  const label = type?.trim() || UNKNOWN_LABEL
  // __proto__ 같은 값이 들어와도 Object.prototype 을 읽지 않는다.
  const icon = Object.hasOwn(ICONS, label) ? ICONS[label] : UNKNOWN_ICON
  return { icon: icon ?? UNKNOWN_ICON, label }
}
