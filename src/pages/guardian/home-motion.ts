import { useState } from 'react'
import type { AlertRecord } from '@/features/guardian-alerts/records'
import type { GuardianStatusMode } from '@/features/guardian-alerts/use-guardian-status'
import type { HeroMotion } from '@/shared/ui/HeroCard'

// 보호자 홈(/guardian) 움직임(#125). 화면을 보는 동안 스트림으로 상태가 바뀐 순간에만 움직인다.
// 처음 열 때, 탭을 오갈 때(캐시로 바로 그림), 불러오기나 오류에서 넘어올 때는 움직이지 않는다.

type CardMode = Exclude<GuardianStatusMode, 'loading' | 'error'>

/**
 * 바뀐 상태마다 퍼지는 원. 원은 "신호가 왔다"로 읽혀서(#109) 긴급만 3번, 응답대기(새 알림)와 안전은 한 번 옅게 퍼진다.
 * 평상시(대기)로 돌아갈 때는 보호자가 "확인했어요"를 눌렀거나 30분이 지난 것이라 퍼지지 않는다.
 */
const SIGNALS: Record<CardMode, HeroMotion | null> = {
  idle: null,
  waiting: 'hello',
  safe: 'hello',
  emergency: 'urgent',
}

function isCardMode(mode: GuardianStatusMode): mode is CardMode {
  return mode !== 'loading' && mode !== 'error'
}

export type StatusSignal = { motion: HeroMotion; key: number }

/**
 * 카드 상태가 다른 카드 상태로 바뀐 렌더에서 원을 고른다. key 가 늘어 같은 원(응답대기 → 안전)도 다시 퍼진다.
 * 이전 렌더의 값은 state 로 들고 렌더 중에 비교한다(effect 를 쓰면 한 프레임 늦게 퍼진다).
 */
export function useStatusSignal(mode: GuardianStatusMode): StatusSignal | null {
  const [previous, setPrevious] = useState(mode)
  const [signal, setSignal] = useState<StatusSignal | null>(null)
  if (mode !== previous) {
    setPrevious(mode)
    if (isCardMode(previous) && isCardMode(mode)) {
      const motion = SIGNALS[mode]
      setSignal(motion ? { motion, key: (signal?.key ?? 0) + 1 } : null)
    } else {
      setSignal(null)
    }
  }
  return signal
}

/** 최근 기록 한 줄의 key. 같은 기록은 늘 같은 값이다. */
export function recordKey(record: AlertRecord): string {
  const childId = record.kind === 'alert-received' ? 0 : record.childId
  return `${record.kind}-${childId}-${record.at}`
}

/**
 * 화면을 보는 동안 새로 온 기록인지. 카드를 처음 그릴 때 있던 기록은 모두 본 것으로 둔다.
 * ready 는 카드를 그릴 수 있게 된 때(loading, error 가 아님)다.
 */
export function useFreshRecords(
  records: readonly AlertRecord[],
  ready: boolean,
): (record: AlertRecord) => boolean {
  const [known, setKnown] = useState<ReadonlySet<string> | null>(null)
  if (ready && known === null) setKnown(new Set(records.map(recordKey)))
  else if (!ready && known !== null) setKnown(null)
  return (record) => known !== null && !known.has(recordKey(record))
}
