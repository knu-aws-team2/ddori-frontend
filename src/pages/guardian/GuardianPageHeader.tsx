import type { ReactNode } from 'react'
import { useMyGuardian } from '@/entities/guardian/api'
import { guardianAlertMessages as m } from '@/features/guardian-alerts/messages'
import { Header } from '@/shared/ui/Header'

// Header 는 빈 글자 자리에 회색 막대를 그린다.
const PENDING = ''

/**
 * 보호자 화면들의 Header/보호자(67:501). 이름은 내 정보, 배지는 "아이 이름 보호자"다.
 * children 은 Header 의 가운데 칸(종 버튼 왼쪽)에 그린다.
 *
 * - 내 정보나 아이 이름을 받는 동안은 글자 대신 회색 막대로 자리만 잡는다.
 *   전에는 "보호자"를 넣어 두어서 "보호자 / 보호자"가 보였다가 이름으로 바뀌었다.
 * - 내 정보를 못 받으면 이름 자리에 "보호자"를 쓴다. 이때 아이 이름도 없으면 배지를 그리지 않아
 *   "보호자"가 두 번 나오지 않게 한다.
 */
export function GuardianPageHeader({
  childName,
  childPending = false,
  children,
}: {
  childName: string | undefined
  /** 아이 이름을 아직 받는 중인지. true 이고 이름이 없으면 배지 자리에 막대를 둔다. */
  childPending?: boolean
  children?: ReactNode
}) {
  const guardian = useMyGuardian()
  // 오프라인이라 멈춘 조회(paused)는 기다려도 오지 않으니 받는 중으로 치지 않는다.
  const guardianPending =
    guardian.isPending && guardian.fetchStatus !== 'paused'
  const name =
    guardian.data?.name || (guardianPending ? PENDING : m.guardianFallback)
  let badge: string | undefined
  if (childName) badge = m.guardianBadge(childName)
  else if (childPending) badge = PENDING
  else if (name !== m.guardianFallback) badge = m.guardianFallback
  return (
    <Header role="guardian" name={name} badge={badge}>
      {children}
    </Header>
  )
}
