import { useRef } from 'react'
import { disasterTypeOf } from '@/entities/alert/disaster-type'
import type { ChildStatus } from '@/features/guardian-alerts/child-state'
import { guardianAlertMessages as m } from '@/features/guardian-alerts/messages'
import {
  announcementText,
  childStateLabel,
  helpLocationText,
} from '@/features/guardian-alerts/status-text'
import { useGuardianStatus } from '@/features/guardian-alerts/use-guardian-status'
import { HelpLocationMapView } from '@/features/guardian-alerts/ui/HelpLocationMapView'
import { PushOptInCard } from '@/features/push/ui/PushOptInCard'
import { GuardianPageHeader } from '@/pages/guardian/GuardianPageHeader'
import {
  recordKey,
  type StatusSignal,
  useFreshRecords,
  useStatusSignal,
} from '@/pages/guardian/home-motion'
import { MapPlaceholder } from '@/pages/guardian/MapPlaceholder'
import { ProblemBox } from '@/pages/guardian/ProblemBox'
import { RecordRow } from '@/pages/guardian/RecordRow'
import { Button } from '@/shared/ui/Button'
import { useWarmUrgentImage } from '@/pages/guardian/use-warm-urgent-image'
import {
  HeroCard,
  type HeroCharacter,
  type HeroTone,
} from '@/shared/ui/HeroCard'
import { Icon } from '@/shared/ui/Icon'

type Status = ReturnType<typeof useGuardianStatus>
type CardStatus = Status & { mode: 'idle' | 'waiting' | 'safe' | 'emergency' }

const TONES: Record<CardStatus['mode'], HeroTone> = {
  idle: 'pink',
  waiting: 'yellow',
  safe: 'green',
  // Figma P-04 처럼 진한 빨강. 아이 재난 알림(red, 연한 빨강)과 같은 색이면 평상시 분홍과 구분이 안 된다
  emergency: 'danger',
}

// 긴급만 놀라서 달리는 리리다. 웃는 리리면 지나가며 보는 보호자가 "별일 없구나"로 읽는다(#155)
const CHARACTERS: Record<CardStatus['mode'], HeroCharacter> = {
  idle: 'riri',
  waiting: 'riri',
  safe: 'riri',
  emergency: 'riri-urgent',
}

/** 응답대기 설명. 아이가 한 명이면 Figma 54:555 처럼 "응답 기다리는 중, 재알림 N회"로 쓴다. */
function waitingBody(children: readonly ChildStatus[], fallback: string) {
  if (children.length !== 1) return fallback
  const { state } = children[0]!
  if (state.kind === 'no-response' && state.remindCount > 0) {
    return m.heroWaitingReminded(state.remindCount)
  }
  return m.stateWaiting
}

/**
 * HeroCard 제목과 설명. 상태를 고르는 규칙은 훅에 있고, 여기서는 Figma 문구로 옮기기만 한다.
 * - 대기: Figma 43:206 리리 인사.
 * - 안전: 첫 아이 이름(여럿이면 아래 아이별 상태 줄에서 모두 보인다).
 * - 긴급: 훅의 카드 제목(도와줘요라고 답한 아이 이름)과 위치를 보라는 안내.
 *   Figma 54:695 는 "도와줘요!" 만 쓰지만, 누가 도움을 청했는지 바로 보이게 이름을 둔다.
 *   위치 요약(오차)은 바로 아래 위치 카드에 있어서 카드에 같은 문장을 두 번 쓰지 않는다.
 */
function heroOf(status: CardStatus): { title: string; description: string } {
  const { mode, card, children } = status
  switch (mode) {
    case 'idle':
      return { title: m.heroIdle, description: m.heroIdleBody }
    case 'waiting':
      return {
        title: m.cardWaiting,
        description: waitingBody(children, card?.body ?? m.stateWaiting),
      }
    case 'safe':
      return {
        title: m.cardSafe(children[0]?.childName ?? ''),
        description: m.cardSafeBody,
      }
    case 'emergency':
      return {
        title: card?.title ?? m.cardHelp(''),
        description: m.heroHelpBody,
      }
  }
}

function isCardStatus(status: Status): status is CardStatus {
  return status.mode !== 'loading' && status.mode !== 'error'
}

/**
 * P-01~P-04 보호자 메인(/guardian). 아이 상태에 따라 한 화면에서 바뀐다.
 * Figma 43:206(대기), 54:555(응답대기), 54:623(안전), 54:695(긴급).
 * 상태, 위치, 기록, 연결 안내, 다시 불러오기는 useGuardianStatus 를 그대로 쓴다.
 *
 * 시안과 다른 점(보호자 API 에 없는 값이라 두지 않는다):
 * - 정보 줄의 "행동 카드 1/3 완료": 보호자 아이 상태 API 에 아이의 행동 카드 진행이 없다.
 * - "위치: 하늘로 12": 주소 없이 위경도만 와서 위치 요약(오차)과 받은 시각으로 쓴다.
 *   실제 위치가 필요하면 좌표를 펼쳐 볼 수 있다.
 * - "119 안내됨", "괜찮아요 배지 지급" 기록: API 에 없어 훅의 records 만 쓴다.
 */
export function GuardianHomePage() {
  const mainRef = useRef<HTMLElement>(null)
  const status = useGuardianStatus()
  useWarmUrgentImage()
  const signal = useStatusSignal(status.mode)
  const isFresh = useFreshRecords(status.records, isCardStatus(status))
  const firstChild = status.children[0]
  const announcement = status.announcement
  const announced = announcement ? announcementText(announcement) : ''
  const urgent = announcement?.kind === 'help'
  const handleDismiss = () => {
    status.dismiss()
    mainRef.current?.focus()
    mainRef.current?.scrollIntoView?.({ block: 'start' })
  }

  return (
    <main
      ref={mainRef}
      tabIndex={-1}
      className="flex flex-col gap-3 pt-7.5 pb-4 focus:outline-none"
    >
      <h1 className="sr-only">보호자 화면</h1>
      {/* 설정 링크는 Header 오른쪽에 늘 있다. */}
      <GuardianPageHeader
        childName={firstChild?.childName}
        childPending={status.mode === 'loading'}
      />

      {/* 스트림으로 바뀐 상태를 알린다. 도와줘요는 바로 끼어들어 읽히도록 alert 로 둔다. */}
      <p role="status" className="sr-only">
        {urgent ? '' : announced}
      </p>
      <p role="alert" className="sr-only">
        {urgent ? announced : ''}
      </p>

      {/* 처음부터 못 받았으면(error) 아래 안내 상자가 같은 내용을 말하므로 연결 안내는 두지 않는다. */}
      {status.connectionNotice && status.mode !== 'error' ? (
        <p className="flex items-center gap-1.5 text-meta text-ink-muted">
          <Icon name="status" size={16} />
          {status.connectionNotice}
        </p>
      ) : null}

      <StatusBody
        status={status}
        signal={signal}
        isFresh={isFresh}
        onDismiss={handleDismiss}
      />
    </main>
  )
}

function StatusBody({
  status,
  signal,
  isFresh,
  onDismiss,
}: {
  status: Status
  /** 화면을 보는 동안 상태가 바뀌었을 때 퍼질 원(#125). 없으면 원이 없다. */
  signal: StatusSignal | null
  /** 화면을 보는 동안 새로 온 기록 줄인지(#125). */
  isFresh: (record: Status['records'][number]) => boolean
  onDismiss: () => void
}) {
  if (status.mode === 'loading') {
    return (
      // 다 받은 화면(히어로 카드와 정보 줄)과 같은 자리를 잡아, 받은 뒤 화면이 덜컥 밀리지 않게 한다.
      <div aria-busy className="flex flex-col gap-3">
        <p className="sr-only">{m.loading}</p>
        <div
          aria-hidden
          className="h-95.5 rounded-hero animate-pulse bg-surface-sunken motion-reduce:animate-none"
        />
        <div
          aria-hidden
          className="h-19 rounded-card animate-pulse bg-surface-sunken motion-reduce:animate-none"
        />
      </div>
    )
  }
  if (!isCardStatus(status)) {
    return (
      <ProblemBox
        message={status.problem === 'offline' ? m.offline : m.error}
        retryLabel={m.retry}
        onRetry={status.retry}
      />
    )
  }

  const hero = heroOf(status)
  const { alert, children, helpLocations, records } = status
  return (
    <>
      {status.problem ? (
        <ProblemBox
          message={status.problem === 'offline' ? m.staleOffline : m.staleError}
          retryLabel={m.retry}
          onRetry={status.retry}
        />
      ) : null}

      <HeroCard
        character={CHARACTERS[status.mode]}
        tone={TONES[status.mode]}
        title={hero.title}
        description={hero.description}
        motion={signal?.motion}
        replayKey={signal?.key}
      />

      {/* 안심한 보호자가 바로 누르도록 카드 바로 아래에 둔다. 기록 아래에 두면 첫 화면에서 탭바에 가린다 */}
      {status.mode === 'safe' ? (
        <Button color="pink" size="S" onClick={onDismiss}>
          {m.confirmSafe}
        </Button>
      ) : null}

      {status.mode === 'idle' ? (
        <PushOptInCard role="GUARDIAN" placement="home" />
      ) : null}

      {alert && status.mode !== 'idle' ? (
        <p className="flex items-center gap-3 rounded-card bg-guardian-soft p-4 font-display text-card-title text-ink">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-sm bg-guardian-muted text-guardian-strong">
            <Icon name="status" />
          </span>
          {m.alertReceived(disasterTypeOf(alert.disasterType).label)}
        </p>
      ) : null}

      {status.mode !== 'idle' && children.length > 1 ? (
        <ul
          aria-label={m.childrenHeading}
          className="flex flex-col gap-1 rounded-card bg-guardian-soft px-4 py-3"
        >
          {children.map((child) => (
            <li
              key={child.childId}
              className="flex justify-between gap-3 text-body-sm"
            >
              <span className="font-bold">{child.childName}</span>
              <span>{childStateLabel(child.state)}</span>
            </li>
          ))}
        </ul>
      ) : null}

      {status.mode === 'emergency'
        ? helpLocations.map((help) => {
            const text = helpLocationText(help)
            const headingId = `help-location-${help.childId}`
            return (
              <section
                key={help.childId}
                aria-labelledby={headingId}
                className="flex flex-col gap-2 rounded-card bg-danger-subtle p-4"
              >
                <h2
                  id={headingId}
                  className="flex items-center gap-1.5 font-display text-card-title text-danger-strong"
                >
                  <Icon name="pin" size={20} />
                  {text.heading}
                </h2>
                <p className="text-body-sm font-bold">{text.summary}</p>
                {text.receivedAt ? (
                  <p className="text-meta text-ink-muted">{text.receivedAt}</p>
                ) : null}
                {text.coordinates ? (
                  <details className="text-body-sm text-ink">
                    <summary className="cursor-pointer py-2">
                      {m.locationCoordinates}
                    </summary>
                    <p>{text.coordinates}</p>
                  </details>
                ) : null}
                {help.location ? (
                  <HelpLocationMapView
                    childName={help.childName}
                    location={help.location}
                    fallback={<MapPlaceholder />}
                  />
                ) : null}
              </section>
            )
          })
        : null}

      {status.mode !== 'idle' && records.length > 0 ? (
        <section aria-labelledby="guardian-records" className="mt-3">
          <h2
            id="guardian-records"
            className="mb-3 font-display text-title-sm text-ink"
          >
            {m.recordsHeading}
          </h2>
          <ol
            aria-labelledby="guardian-records"
            className="flex flex-col gap-2"
          >
            {records.map((record) => (
              <RecordRow
                key={recordKey(record)}
                record={record}
                fresh={isFresh(record)}
              />
            ))}
          </ol>
        </section>
      ) : null}
    </>
  )
}
