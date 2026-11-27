import { useEffect, useRef, useState } from 'react'
import { useChildMe } from '@/entities/child/api'
import { alertMessages } from '@/features/child-alerts/messages'
import { AlertView } from '@/features/child-alerts/ui/AlertView'
import {
  useCurrentChildAlert,
  type CurrentAlertProblem,
} from '@/features/child-alerts/use-current-child-alert'
import { PushOptInCard } from '@/features/push/ui/PushOptInCard'
import { ChildBadges } from '@/pages/child/ChildBadges'
import { LevelProgressBubble } from '@/pages/child/LevelProgressBubble'
import { hasGreetedHome, markHomeGreeted } from '@/pages/child/home-greeting'
import { childHomeMessages } from '@/pages/child/home-messages'
import { getAccessToken } from '@/shared/api/access-token'
import { Button } from '@/shared/ui/Button'
import { Header } from '@/shared/ui/Header'
import { HeroCard } from '@/shared/ui/HeroCard'
import { Icon } from '@/shared/ui/Icon'

// 이름, 레벨을 불러오기 전에도 헤더 높이가 흔들리지 않게 빈칸을 둔다.
const BLANK = ' '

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
  const token = getAccessToken()
  const [greet] = useState(() => !hasGreetedHome(token))
  const mainRef = useRef<HTMLElement>(null)
  const current = useCurrentChildAlert()
  useEffect(() => {
    if (current.mode === 'idle') markHomeGreeted(token)
  }, [current.mode, token])
  const { data: me } = useChildMe()
  const name = me?.name ?? BLANK
  const badge =
    me?.level !== undefined && me?.levelTitle
      ? `LV.${me.level} ${me.levelTitle}`
      : BLANK
  const handleDismiss = () => {
    current.dismiss()
    mainRef.current?.focus()
    mainRef.current?.scrollIntoView?.({ block: 'start' })
  }

  const headerBadge =
    current.mode === 'idle' ? (
      me?.level !== undefined &&
      me?.levelTitle &&
      me?.totalPoints !== undefined ? (
        <LevelProgressBubble
          label={badge}
          totalPoints={me.totalPoints}
          level={me.level}
        />
      ) : (
        badge
      )
    ) : current.mode === 'loading' ? (
      BLANK
    ) : undefined

  return (
    <main
      ref={mainRef}
      tabIndex={-1}
      className="flex flex-col gap-3 pt-7.5 pb-4 focus:outline-none"
    >
      {/* 재난 알림 화면(K-02~K-04)에서는 할 일에 집중하게 등급 배지를 빼고 이름만 둔다(#88).
          알림을 불러오는 동안은 배지 글자 없이 자리만 두어, 재난 중에 배지가 잠깐 보이지 않게 한다. */}
      <Header role="child" name={name} badge={headerBadge} />
      <h1 className="sr-only">아이 화면</h1>

      {/* 평상시든 재난 알림이든 맨 위는 히어로 카드라 그 자리를 먼저 잡아 둔다. */}
      {current.mode === 'loading' && (
        <div aria-busy className="flex flex-col gap-3">
          <p role="status" className="sr-only">
            {alertMessages.loading}
          </p>
          <div
            aria-hidden
            className="h-95.5 animate-pulse rounded-hero bg-surface-sunken motion-reduce:animate-none"
          />
          <div
            aria-hidden
            className="h-26 animate-pulse rounded-card bg-surface-sunken motion-reduce:animate-none"
          />
        </div>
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
          <PushOptInCard role="CHILD" placement="home" />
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
            onDismiss={handleDismiss}
          />
        </>
      )}
    </main>
  )
}
