import { flushSync } from 'react-dom'
import { Link, useNavigate } from 'react-router'
import { useGuardianChildBadges, type ChildBadge } from '@/entities/badge/api'
import { badgeImageByCode } from '@/entities/badge/images'
import {
  useMyChildren,
  useMyGuardian,
  type GuardianChild,
} from '@/entities/guardian/api'
import { useLogout } from '@/features/auth/use-logout'
import { formatRemaining } from '@/features/child-link/link-code'
import { messages as linkMessages } from '@/features/child-link/messages'
import { useLinkCode } from '@/features/child-link/use-link-code'
import { PushOptInCard } from '@/features/push/ui/PushOptInCard'
import { GuardianPageHeader } from '@/pages/guardian/GuardianPageHeader'
import { ProblemBox } from '@/pages/guardian/ProblemBox'
import { settingsMessages as m } from '@/pages/guardian/settings-messages'
import { isApiError } from '@/shared/api/api-error'
import { paths } from '@/shared/lib/paths'
import { useOnlineStatus } from '@/shared/lib/use-online-status'
import { Button } from '@/shared/ui/Button'
import { CardHeading } from '@/shared/ui/CardHeading'
import { Icon } from '@/shared/ui/Icon'

/**
 * P-06 설정(/guardian/settings). Figma 54:856.
 * TabBar 에 설정 탭이 없어 모든 보호자 화면 Header 오른쪽의 설정 링크로 들어온다.
 *
 * 시안과 다른 점:
 * - 연결된 아이: "(초3), 동의 완료"는 아이 목록 API(GET /api/guardians/me/children)에 없어 이름과 지역을 쓴다.
 *   아이마다 새 연결 코드를 받을 수 있다(이전 코드는 바로 못 쓴다).
 * - 보호자 연락처: backend 에 보호자 연락처가 없다. 대신 내 정보(GET /api/guardians/me)의 이름과 아이디로 "내 계정" 카드를 둔다.
 * - 배지 현황: 보호자용 배지 API(GET /api/guardians/me/children/{childId}/badges)로 연결된 아이마다 배지 5종을 보여 준다.
 *   아이 목록을 불러오는 중이거나 실패했거나 아이가 없으면 위 "연결된 아이" 카드가 안내하므로 이 카드는 두지 않는다.
 * - 카드 순서: 연결된 아이, 재난 알림 받기, 배지 현황, 내 계정. 급한 설정(아이 연결, 알림)을 위에 둔다.
 * - 로그아웃: 시안에 없지만 시연에 필요해 맨 아래에 둔다.
 */
export function GuardianSettingsPage() {
  const children = useMyChildren()
  const logout = useLogout()
  const navigate = useNavigate()

  return (
    <main className="flex flex-col gap-3 pt-7.5">
      <h1 className="sr-only">{m.pageTitle}</h1>
      <GuardianPageHeader
        childName={children.data?.[0]?.name}
        childPending={children.isPending && !children.isPaused}
      />

      <ChildrenCard query={children} />
      <PushOptInCard role="GUARDIAN" placement="settings" />
      <BadgesCard query={children} />
      <AccountCard />

      <p className="text-meta text-ink-muted">{m.under14}</p>

      <Button
        color="white"
        size="S"
        className="mt-3"
        onClick={() => {
          // 토큰을 지우면 경로 보호가 보호자 로그인(/login)으로 보낸다. 그 이동을 먼저 끝낸 뒤 시작 화면(/)으로 바꾼다.
          flushSync(logout)
          void navigate('/', { replace: true })
        }}
      >
        {m.logout}
      </Button>
    </main>
  )
}

function ChildrenCard({ query }: { query: ReturnType<typeof useMyChildren> }) {
  const online = useOnlineStatus()
  const listed = (query.data ?? []).filter(
    (child): child is GuardianChild & { id: number } =>
      typeof child.id === 'number',
  )

  let body
  if (query.isPending && !query.isPaused) {
    body = (
      // 아이 한 명 칸(이름, 연결 코드)과 같은 크기의 흰 칸으로 자리를 잡는다.
      <div aria-busy>
        <p className="sr-only">{m.childrenLoading}</p>
        <div
          aria-hidden
          className="h-32.5 rounded-md bg-surface animate-pulse motion-reduce:animate-none"
        />
      </div>
    )
  } else if (query.isError || query.isPending) {
    const offline =
      query.isPaused ||
      !online ||
      (isApiError(query.error) && query.error.kind === 'network')
    body = (
      <ProblemBox
        message={offline ? m.childrenOffline : m.childrenError}
        retryLabel={m.childrenRetry}
        onRetry={() => void query.refetch()}
      />
    )
  } else if (listed.length === 0) {
    body = (
      <div className="flex flex-col gap-3">
        <p className="text-body-sm">{m.childrenEmpty}</p>
        {/* 아이 등록 폼은 가입 완료 화면(S-05)에 있다. */}
        <Link
          to={paths.signupDone}
          className="flex h-11.5 items-center justify-center rounded-md bg-guardian font-display text-card-title text-ink shadow-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        >
          {m.registerChild}
        </Link>
      </div>
    )
  } else {
    body = (
      <ul aria-labelledby="settings-children" className="flex flex-col gap-3">
        {listed.map((child) => (
          <ChildLinkItem key={child.id} child={child} />
        ))}
      </ul>
    )
  }

  return (
    <section
      aria-labelledby="settings-children"
      className="flex flex-col gap-3 rounded-card bg-guardian-soft p-4"
    >
      <CardHeading
        tone="guardian"
        id="settings-children"
        icon="family"
        title={m.childrenHeading}
        description={
          listed.length > 0 ? m.childrenCount(listed.length) : undefined
        }
      />
      {body}
    </section>
  )
}

/** 아이 한 명과 새 연결 코드. 코드는 useLinkCode 의 화면 상태에만 있고 저장소, URL, 로그에 남기지 않는다. */
function ChildLinkItem({ child }: { child: GuardianChild & { id: number } }) {
  const link = useLinkCode(child.id)
  const nameId = `settings-child-${child.id}`
  return (
    <li
      aria-labelledby={nameId}
      className="flex flex-col gap-2 rounded-md bg-surface p-3"
    >
      <p className="flex flex-wrap items-baseline gap-x-2">
        <span id={nameId} className="text-body font-bold">
          {child.name}
        </span>
        <span className="text-meta text-ink-muted">
          {child.regionName || m.regionMissing}
        </span>
      </p>

      {link.issued ? (
        <div className="flex flex-col items-center gap-1 rounded-sm bg-guardian-soft py-3">
          <p className="text-meta text-ink-muted">{m.linkCodeLabel}</p>
          <p className="font-display text-hero tracking-widest text-ink">
            {link.issued.code}
          </p>
          <p className="text-meta text-guardian-strong">
            {m.linkCodeRemaining(formatRemaining(link.remainingMs))}
          </p>
        </div>
      ) : null}

      <p role="status" className="text-meta text-ink-muted">
        {link.notice ?? (link.expired ? linkMessages.expired : m.linkCodeHint)}
      </p>
      {link.error ? (
        <p role="alert" className="text-meta font-bold text-danger-strong">
          {link.error}
        </p>
      ) : null}

      <Button
        color="pink"
        size="S"
        disabled={link.isPending}
        aria-describedby={nameId}
        onClick={() => void link.reissue()}
      >
        {link.isPending ? m.newLinkCodePending : m.newLinkCode}
      </Button>
    </li>
  )
}

/** 연결된 아이마다 배지 현황. 아이 목록이 있을 때만 보인다. */
function BadgesCard({ query }: { query: ReturnType<typeof useMyChildren> }) {
  const listed = (query.data ?? []).filter(
    (child): child is GuardianChild & { id: number } =>
      typeof child.id === 'number',
  )
  if (listed.length === 0) return null

  return (
    <section
      aria-labelledby="settings-badges"
      className="flex flex-col gap-3 rounded-card bg-guardian-soft p-4"
    >
      <CardHeading
        tone="guardian"
        id="settings-badges"
        icon="badge"
        title={m.badgesHeading}
        description={m.badgesDescription}
      />
      <ul aria-labelledby="settings-badges" className="flex flex-col gap-3">
        {listed.map((child) => (
          <ChildBadgesItem key={child.id} child={child} />
        ))}
      </ul>
    </section>
  )
}

/** 아이 한 명의 배지 5종. 받은 배지는 그림 그대로, 아직 못 받은 배지는 흐리게 보여 준다. */
function ChildBadgesItem({ child }: { child: GuardianChild & { id: number } }) {
  const badges = useGuardianChildBadges(child.id)
  const online = useOnlineStatus()
  const nameId = `settings-badges-child-${child.id}`
  const childName = child.name ?? ''

  let body
  if (badges.isPending && !badges.isPaused) {
    body = (
      // 받은 개수 줄과 배지 5칸 줄 자리에 막대와 빈 동그라미를 둔다.
      <div aria-busy className="flex flex-col gap-2">
        <p className="sr-only">{m.badgesLoading}</p>
        <span
          aria-hidden
          className="h-4.5 w-36 rounded-full bg-surface-sunken animate-pulse motion-reduce:animate-none"
        />
        <div aria-hidden className="grid h-23.5 grid-cols-5 items-start gap-1">
          {[0, 1, 2, 3, 4].map((i) => (
            <span
              key={i}
              className="mx-auto size-12 rounded-full bg-surface-sunken animate-pulse motion-reduce:animate-none"
            />
          ))}
        </div>
      </div>
    )
  } else if (badges.isError || badges.isPending) {
    const offline =
      badges.isPaused ||
      !online ||
      (isApiError(badges.error) && badges.error.kind === 'network')
    body = (
      <ProblemBox
        message={offline ? m.badgesOffline : m.badgesError}
        retryLabel={m.badgesRetry(childName)}
        onRetry={() => void badges.refetch()}
      />
    )
  } else {
    const list = badges.data
    const earnedCount = list.filter((badge) => badge.earned).length
    body = (
      <>
        <p className="text-meta text-guardian-strong">
          {m.badgesCount(earnedCount, list.length)}
        </p>
        <ul aria-labelledby={nameId} className="grid grid-cols-5 gap-1">
          {list.map((badge) => (
            <BadgeItem key={badge.id ?? badge.code} badge={badge} />
          ))}
        </ul>
      </>
    )
  }

  return (
    <li
      aria-labelledby={nameId}
      className="flex flex-col gap-2 rounded-md bg-surface p-3"
    >
      <p id={nameId} className="text-body font-bold">
        {childName}
      </p>
      {body}
    </li>
  )
}

function BadgeItem({ badge }: { badge: ChildBadge }) {
  const earned = badge.earned === true
  const image = badge.code ? badgeImageByCode[badge.code] : undefined
  return (
    <li className="flex flex-col items-center gap-1 text-center">
      {image ? (
        <img
          src={image}
          alt=""
          className={`size-12 object-contain ${earned ? '' : 'opacity-40 grayscale'}`}
        />
      ) : (
        // 그림이 없는 배지(새로 추가된 배지)는 학습 탭처럼 점선 원과 배지 아이콘으로 둔다.
        <span
          aria-hidden
          className={`flex size-12 items-center justify-center rounded-full border-2 border-dashed ${
            earned
              ? 'border-accent bg-accent-soft text-ink'
              : 'border-border text-ink-subtle'
          }`}
        >
          <Icon name="badge" size={24} />
        </span>
      )}
      <span className="text-meta break-keep text-ink">{badge.name}</span>
      <span className="sr-only">
        {earned ? m.badgeEarned : m.badgeNotEarned}
      </span>
    </li>
  )
}

function AccountCard() {
  const guardian = useMyGuardian()
  let description: string
  if (guardian.isPending) description = m.accountLoading
  else if (guardian.isError) description = m.accountError
  else {
    const { name, loginId } = guardian.data
    description = [name, loginId ? m.accountLoginId(loginId) : '']
      .filter(Boolean)
      .join(', ')
  }
  return (
    <section
      aria-labelledby="settings-account"
      className="rounded-card bg-guardian-soft p-4"
    >
      <CardHeading
        tone="guardian"
        id="settings-account"
        icon="lock"
        title={m.accountHeading}
        description={description}
      />
    </section>
  )
}
