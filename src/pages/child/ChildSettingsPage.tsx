import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useNavigate } from 'react-router'
import { useChildMe } from '@/entities/child/api'
import { useLogout } from '@/features/auth/use-logout'
import { PushOptInCard } from '@/features/push/ui/PushOptInCard'
import { useLearningLock } from '@/features/training/use-learning-lock'
import { ChildBadges } from '@/pages/child/ChildBadges'
import { childSettingsMessages as m } from '@/pages/child/settings-messages'
import { isApiError } from '@/shared/api/api-error'
import { useOnlineStatus } from '@/shared/lib/use-online-status'
import { Button } from '@/shared/ui/Button'
import { Header } from '@/shared/ui/Header'
import { CardHeading } from '@/shared/ui/CardHeading'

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
 * - 재난 알림 받기: 재난 중에도 보이고, 이미 받고 있으면 그렇다고 알려 준다(#103)
 * - 배지 현황: K-01 "내 배지" 칸을 그대로 쓴다(GET /api/children/me/badges)
 * - 재난 중에는 알림 응답과 알림 켜기에 집중하게 놀이 요소(헤더 레벨 배지, 내 정보의 레벨 행, 내 배지 칸)를 숨긴다(#120).
 *   재난 중인지는 학습 잠금(useLearningLock)과 같은 기준으로 본다. 확인하는 동안에도 보이지 않게 해서, 재난 중에 잠깐 비치지 않게 한다.
 * - 로그아웃: 연결 코드는 한 번만 쓸 수 있어서, 실수로 나가지 않게 화면 안에서 한 번 더 묻는다.
 * - 보호자 연락처는 backend에 데이터와 API가 없어 두지 않는다.
 */
export function ChildSettingsPage() {
  const me = useChildMe()
  const lock = useLearningLock()
  const playful = lock === 'unlocked'

  // 확인하는 동안은 배지 글자 없이 자리만 두고, 재난 중이면 배지를 빼고 이름만 둔다(홈 화면과 같다).
  const headerBadge = playful
    ? (levelText(me.data) ?? BLANK)
    : lock === 'loading'
      ? BLANK
      : undefined

  return (
    <main className="flex flex-col gap-3 pt-7.5 pb-4">
      <Header role="child" name={me.data?.name ?? BLANK} badge={headerBadge} />
      <h1 className="sr-only">{m.pageTitle}</h1>

      <MeCard query={me} showLevel={playful} />
      <PushOptInCard role="CHILD" placement="settings" />
      {playful && (
        <div className="rounded-card bg-primary-subtle px-2 pb-4">
          <ChildBadges />
        </div>
      )}
      <LogoutArea />
    </main>
  )
}

function MeCard({
  query,
  showLevel,
}: {
  query: ReturnType<typeof useChildMe>
  showLevel: boolean
}) {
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
    const rows: (readonly [string, string])[] = [
      [m.meName, query.data.name || BLANK],
      ...(showLevel
        ? [[m.meLevel, levelText(query.data) ?? BLANK] as const]
        : []),
      [m.meRegion, query.data.regionName || m.meNoRegion],
    ]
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
      <CardHeading
        id="child-settings-me"
        icon="smile"
        title={m.meHeading}
        tone="child"
      />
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
