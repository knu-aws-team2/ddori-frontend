import type { ReactNode } from 'react'
import { useMyGuardian } from '@/entities/guardian/api'
import { guardianAlertMessages as m } from '@/features/guardian-alerts/messages'
import { Header } from '@/shared/ui/Header'

/**
 * 보호자 화면들의 Header/보호자(67:501). 이름은 내 정보, 배지는 "아이 이름 보호자"다.
 * children 은 Header 의 가운데 칸(종 버튼 왼쪽)에 그린다.
 */
export function GuardianPageHeader({
  childName,
  children,
}: {
  childName: string | undefined
  children?: ReactNode
}) {
  const guardian = useMyGuardian()
  return (
    <Header
      role="guardian"
      name={guardian.data?.name || m.guardianFallback}
      badge={childName ? m.guardianBadge(childName) : m.guardianFallback}
    >
      {children}
    </Header>
  )
}
