import type { ChildAlert } from '@/entities/alert/api'
import { disasterTypeOf } from '@/entities/alert/disaster-type'
import { alertMessages } from '@/features/child-alerts/messages'
import { AlertVoiceButton } from '@/features/child-alerts/ui/AlertVoiceButton'
import { HeroCard } from '@/shared/ui/HeroCard'
import type { IconName } from '@/shared/ui/Icon'

// 재난 종류별 Figma 아이콘. 없는 종류는 경고 아이콘을 쓴다.
const DISASTER_ICONS: Readonly<Record<string, IconName>> = {
  지진: 'earthquake',
  화재: 'fire',
  산불: 'fire',
  호우: 'heavy-rain',
  홍수: 'heavy-rain',
  태풍: 'heavy-rain',
  산사태: 'heavy-rain',
  폭염: 'sun',
}

function disasterIcon(label: string): IconName {
  return Object.hasOwn(DISASTER_ICONS, label)
    ? (DISASTER_ICONS[label] ?? 'warning')
    : 'warning'
}

/** K-02, K-03 위쪽 빨강 카드(Figma 55:1498). 제목은 쉬운 말로 바꾼 문장이다. */
export function AlertHero({ alert }: { alert: ChildAlert }) {
  const { label } = disasterTypeOf(alert.disasterType)
  const title = alert.easyMessage?.trim() || alertMessages.alertFallbackTitle
  return (
    <HeroCard
      character="toto-evacuate"
      tone="red"
      title={title}
      motion="alert"
      // 그림을 줄여 괜찮아요, 도와줘요 버튼이 첫 화면에 들어오게 한다
      compact
      badge={{ icon: disasterIcon(label), label }}
      figureAction={
        alert.id === undefined ? undefined : (
          <AlertVoiceButton alertId={alert.id} text={title} />
        )
      }
    />
  )
}
