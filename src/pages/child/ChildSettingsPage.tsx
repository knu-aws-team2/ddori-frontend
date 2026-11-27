import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useNavigate } from 'react-router'
import { useChildMe } from '@/entities/child/api'
import { useLogout } from '@/features/auth/use-logout'
import { ChildBadges } from '@/pages/child/ChildBadges'
import { childSettingsMessages as m } from '@/pages/child/settings-messages'
import { isApiError } from '@/shared/api/api-error'
import { useOnlineStatus } from '@/shared/lib/use-online-status'
import { Button } from '@/shared/ui/Button'
import { Header } from '@/shared/ui/Header'
import { Icon } from '@/shared/ui/Icon'

// 내 정보를 받기 전에도 헤더 높이가 흔들리지 않게 빈칸을 둔다.
const BLANK = ' '

function levelText(me: { level?: number; levelTitle?: string } | undefined) {
  return me?.level !== undefined && me.levelTitle
    ? `LV.${me.level} ${me.levelTitle}`
    : undefined
}

/**
 * 아이 설정(/child/settings). Figma에 없는 화면이라 보호자 설정(P-06)의 카드 구조를 따른다(#90).
 * - 내 정보: 이름, 레벨, 우리 동네(GET /api/children/me)
 * - 배지 현황: K-01 "내 배지" 칸을 그대로 쓴다(GET /api/children/me/badges)
 * - 로그아웃: 연결 코드는 한 번만 쓸 수 있어서, 실수로 나가지 않게 화면 안에서 한 번 더 묻는다.
 * - 보호자 연락처는 backend에 데이터와 API가 없어 두지 않는다.
 */
export function ChildSettingsPage() {
  const me = useChildMe()

  return (
    <main className="flex flex-col gap-3 pt-7.5 pb-4">
      <Header
        role="child"
        name={me.data?.name ?? BLANK}
        badge={levelText(me.data) ?? BLANK}
      />
      <h1 className="sr-only">{m.pageTitle}</h1>

      <MeCard query={me} />
      <div className="rounded-card bg-primary-subtle px-2 pb-4">
        <ChildBadges />
      </div>
      <LogoutArea />
    </main>
  )
}

function MeCard({ query }: { query: ReturnType<typeof useChildMe> }) {
  const online = useOnlineStatus()

  let body
  if (query.isPending) {
    body = (
      <p role="status" className="text-body-sm text-ink-muted">
        {m.meLoading}
      </p>
    )
  } else if (query.isError) {
    const offline =
      !online || (isApiError(query.error) && query.error.kind === 'network')
    body = (
      <div role="alert" className="flex flex-col items-start gap-3">
        <p className="text-body-sm text-ink">
          {offline ? m.meOffline : m.meError}
        </p>
        <Button
          size="S"
          color="white"
          icon="retry"
          onClick={() => void query.refetch()}
        >
          {m.meRetry}
        </Button>
      </div>
    )
  } else {
    const rows = [
      [m.meName, query.data.name || BLANK],
      [m.meLevel, levelText(query.data) ?? BLANK],
      [m.meRegion, query.data.regionName || m.meNoRegion],
    ] as const
    body = (
      <dl className="flex flex-col gap-2">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-center justify-between gap-3">
            <dt className="text-body-sm text-ink-muted">{label}</dt>
            <dd className="text-right text-body font-bold text-ink">{value}</dd>
          </div>
        ))}
      </dl>
    )
  }

  return (
    <section
      aria-labelledby="child-settings-me"
      className="flex flex-col gap-3 rounded-card bg-primary-subtle p-4"
    >
      <div className="flex items-center gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-sm bg-primary-soft text-primary-strong">
          <Icon name="smile" />
        </span>
        <h2
          id="child-settings-me"
          className="font-display text-card-title text-ink"
        >
          {m.meHeading}
        </h2>
      </div>
      {body}
    </section>
  )
}

/** 로그아웃 버튼. 누르면 같은 자리에 "정말 나갈까요?"와 나가기, 취소를 보여 준다. */
function LogoutArea() {
  const logout = useLogout()
  const navigate = useNavigate()
  const [confirming, setConfirming] = useState(false)
  const questionRef = useRef<HTMLParagraphElement>(null)
  const logoutButtonRef = useRef<HTMLButtonElement>(null)
  const opened = useRef(false)

  // 묻는 칸이 열리면 질문으로, 닫히면 로그아웃 버튼으로 포커스를 옮겨 스크린 리더가 바뀐 곳을 읽게 한다.
  useEffect(() => {
    if (confirming) {
      opened.current = true
      questionRef.current?.focus()
    } else if (opened.current) {
      logoutButtonRef.current?.focus()
    }
  }, [confirming])

  if (!confirming) {
    return (
      <Button
        ref={logoutButtonRef}
        color="white"
        size="S"
        className="mt-3"
        onClick={() => setConfirming(true)}
      >
        {m.logout}
      </Button>
    )
  }

  return (
    <section
      aria-labelledby="child-logout-question"
      className="mt-3 flex flex-col gap-3 rounded-card bg-danger-subtle p-4 text-center"
    >
      <p
        id="child-logout-question"
        ref={questionRef}
        tabIndex={-1}
        className="font-display text-card-title text-ink outline-none"
      >
        {m.logoutQuestion}
      </p>
      <p className="text-body-sm text-ink">{m.logoutHint}</p>
      <div className="flex gap-2">
        <Button
          color="white"
          size="S"
          className="flex-1"
          onClick={() => setConfirming(false)}
        >
          {m.logoutCancel}
        </Button>
        <Button
          color="red"
          size="S"
          className="flex-1"
          onClick={() => {
            // 토큰을 지우면 경로 보호가 아이 로그인으로 보낸다. 그 이동을 먼저 끝낸 뒤 시작 화면(/)으로 바꾼다.
            flushSync(logout)
            void navigate('/', { replace: true })
          }}
        >
          {m.logoutConfirm}
        </Button>
      </div>
    </section>
  )
}
