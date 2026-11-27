import { useEffect, useState } from 'react'
import { useChildMe } from '@/entities/child/api'
import { alertMessages } from '@/features/child-alerts/messages'
import { AlertView } from '@/features/child-alerts/ui/AlertView'
import {
  useCurrentChildAlert,
  type CurrentAlertProblem,
} from '@/features/child-alerts/use-current-child-alert'
import { ChildBadges } from '@/pages/child/ChildBadges'
import { childHomeMessages } from '@/pages/child/home-messages'
import { Button } from '@/shared/ui/Button'
import { Header } from '@/shared/ui/Header'
import { HeroCard } from '@/shared/ui/HeroCard'
import { Icon } from '@/shared/ui/Icon'

// 이름, 레벨을 불러오기 전에도 헤더 높이가 흔들리지 않게 빈칸을 둔다.
const BLANK = ' '

// 또또 뒤 원이 퍼지는 인사는 앱을 켜고 처음 홈에 왔을 때만 한다(#109). 탭을 오갈 때마다 나오면 금방 거슬린다.
// 새로고침하면 처음으로 돌아간다.
let greeted = false

function StaleNotice({ problem }: { problem: CurrentAlertProblem }) {
  if (!problem) return null
  return (
    <p
      role="status"
      className="flex items-center gap-2 rounded-sm bg-accent-soft px-3 py-2 text-body-sm font-medium text-ink"
    >
      <Icon name="warning" size={18} className="shrink-0" />
      {problem === 'offline'
        ? alertMessages.staleOffline
        : alertMessages.staleError}
    </p>
  )
}

function LoadError({
  offline,
  onRetry,
}: {
  offline: boolean
  onRetry: () => void
}) {
  return (
    <section
      role="alert"
      className="flex flex-col items-center gap-3 rounded-hero bg-surface-muted px-6 py-8 text-center"
    >
      <Icon name="warning" size={32} className="text-ink-muted" />
      <p className="font-display text-section text-ink">
        {offline ? alertMessages.offline : alertMessages.error}
      </p>
      <Button onClick={onRetry}>{alertMessages.retry}</Button>
    </section>
  )
}

/**
 * K-01~K-04 아이 메인(/child). 알림 상태에 따라 한 화면에서 바뀐다.
 * 알림 화면(K-02~K-04)은 AlertView 가 그린다. 평상시(K-01)는 또또 히어로와 내 배지 칸이다.
 */
export function ChildHomePage() {
  const [greet] = useState(() => !greeted)
  useEffect(() => {
    greeted = true
  }, [])
  const current = useCurrentChildAlert()
  const { data: me } = useChildMe()
  const name = me?.name ?? BLANK
  const badge =
    me?.level !== undefined && me?.levelTitle
      ? `LV.${me.level} ${me.levelTitle}`
      : BLANK

  return (
    <main className="flex flex-col gap-3 pt-7.5 pb-4">
      <Header role="child" name={name} badge={badge} />
      <h1 className="sr-only">아이 화면</h1>

      {current.mode === 'loading' && (
        <p role="status" className="py-10 text-center text-ink-muted">
          {alertMessages.loading}
        </p>
      )}

      {current.mode === 'error' && (
        <LoadError
          offline={current.problem === 'offline'}
          onRetry={current.refetch}
        />
      )}

      {current.mode === 'idle' && (
        <>
          <StaleNotice problem={current.problem} />
          <HeroCard
            character="toto"
            tone="green"
            motion={greet ? 'hello' : undefined}
            title={childHomeMessages.heroTitle}
            description={childHomeMessages.heroDescription}
          />
          <ChildBadges />
        </>
      )}

      {current.mode === 'alert' && (
        <>
          <StaleNotice problem={current.problem} />
          <AlertView
            alert={current.alert}
            actionCards={current.actionCards}
            conversion={current.conversion}
            reply={current.reply}
          />
        </>
      )}
    </main>
  )
}
