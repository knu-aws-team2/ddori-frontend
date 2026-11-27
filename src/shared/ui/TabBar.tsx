import { useEffect, useState } from 'react'
import { NavLink } from 'react-router'
import { Icon, type IconName } from '@/shared/ui/Icon'

export type TabBarRole = 'child' | 'guardian'

type Tab = { label: string; to: string; icon: IconName; end?: boolean }

// 탭 순서는 Figma 순서(왼쪽, 가운데 홈, 오른쪽). 경로는 CLAUDE.md 화면 표를 따른다.
const tabs: Record<TabBarRole, Tab[]> = {
  child: [
    { label: '학습', to: '/child/learn', icon: 'learn' },
    { label: '홈', to: '/child', icon: 'home', end: true },
    { label: '대피소', to: '/child/shelter', icon: 'pin' },
  ],
  guardian: [
    // Figma는 학습과 같은 책 아이콘이지만, 기록에 맞는 history 아이콘을 쓴다
    { label: '기록', to: '/guardian/history', icon: 'history' },
    { label: '홈', to: '/guardian', icon: 'home', end: true },
    { label: '대피소', to: '/guardian/shelter', icon: 'pin' },
  ],
}

// 글자와 아이콘은 두 역할 모두 ink(#1a1a1a)를 쓴다. WCAG 상대 휘도로 계산한 대비:
// 아이 탭바 primary(#87dc78) 10.39:1, 선택된 탭 primary-strong(#66b957) 7.16:1
// 보호자 탭바 guardian(#fc93bb) 8.31:1, 선택된 탭 guardian-strong(#e8719e) 6.04:1
// (전에 쓰던 흰 글자는 각각 1.67, 2.43, 2.09, 2.88:1 로 4.5:1 에 못 미쳤다)
const theme = {
  child: { bar: 'bg-primary', active: 'bg-primary-strong', label: '아이 메뉴' },
  guardian: {
    bar: 'bg-guardian',
    active: 'bg-guardian-strong',
    label: '보호자 메뉴',
  },
} as const

/** 잠긴 탭 하나. label 은 스크린 리더가 탭 이름 뒤에 읽고, message 는 눌렀을 때 말풍선으로 보여 준다. */
export type TabLock = { label: string; message: string }
export type TabLocks = Partial<Record<string, TabLock>>

// 잠긴 탭을 눌렀을 때 말풍선을 보여 주는 시간
const LOCK_NOTICE_MS = 2500

type TabBarProps = {
  /** 아이(학습, 홈, 대피소, 초록) 또는 보호자(기록, 홈, 대피소, 분홍) */
  role: TabBarRole
  /**
   * 잠긴 탭. 키는 탭 경로(예: /child/learn)다.
   * 잠긴 탭은 아이콘 오른쪽 위에 자물쇠를 붙이고, 눌러도 옮겨 가지 않고 탭 위에 말풍선(message)을 잠깐 띄운다.
   * 옮겨 가지 않으므로 지금 화면(예: 재난 알림의 따라 해요 체크)이 그대로 남는다.
   */
  locked?: TabLocks
}

/**
 * Figma TabBar/아이(67:543), TabBar/보호자(67:585).
 *
 * 화면 아래에 고정한다. fixed는 브라우저 창 기준이라서 mx-auto max-w-app 으로
 * 데스크톱에서도 폰 프레임(390px) 폭 안에 머물게 했다(AppLayout 주석 참고).
 * 아래 여백은 Figma대로 30px에 아이폰 홈 바 영역(safe-area)을 더한다.
 *
 * TabBar를 쓰는 화면은 콘텐츠가 TabBar에 가리지 않도록
 * 아래 여백을 약 120px(TabBar 90 + 아래 30) 준다. 예: pb-30
 */
export function TabBar({ role, locked }: TabBarProps) {
  const t = theme[role]
  // 말풍선을 띄운 잠긴 탭. 같은 탭을 다시 누르면 시간을 처음부터 센다(count).
  const [notice, setNotice] = useState<{ to: string; count: number } | null>(
    null,
  )
  const noticeLock = notice ? locked?.[notice.to] : undefined
  useEffect(() => {
    if (!notice) return undefined
    const timer = window.setTimeout(() => setNotice(null), LOCK_NOTICE_MS)
    return () => window.clearTimeout(timer)
  }, [notice])
  return (
    // z-30: 화면 안에서 z-index 를 쓴 요소(학습 카드 버튼 z-10, 레벨 진행도 말풍선·정답 시트 z-20)보다 늘 앞에 둔다(#122).
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 mx-auto w-full max-w-app px-gutter pb-[calc(30px+env(safe-area-inset-bottom))]">
      {/* 처음부터 두어야 스크린 리더가 말풍선 문구를 읽는다. 보이는 말풍선은 아래에 따로 그린다.
          화면마다 있는 불러오기 안내(role=status)와 섞이지 않게 aria-live 로 둔다. */}
      <p aria-live="polite" data-lock-status className="sr-only">
        {noticeLock?.message ?? ''}
      </p>
      <nav
        aria-label={t.label}
        className={`pointer-events-auto mx-auto flex h-22.5 w-full max-w-83.25 items-center justify-center gap-4 rounded-card shadow-raised ${t.bar}`}
      >
        {tabs[role].map((tab) => {
          const lock = locked?.[tab.to]
          const showNotice = lock !== undefined && notice?.to === tab.to
          return (
            <div key={tab.to} className="relative">
              {showNotice ? (
                <p
                  key={notice.count}
                  aria-hidden
                  data-lock-notice
                  className={[
                    // 탭바 왼쪽 끝 탭이라 말풍선을 가운데가 아니라 탭 왼쪽에 맞추고, 꼬리만 탭 가운데에 둔다.
                    'absolute bottom-full left-0 mb-3 w-max max-w-60 rounded-md border border-ink/10 bg-surface px-3.5 py-2.5 text-body-sm font-bold text-ink shadow-thumb',
                    // 탭 쪽(아래 왼쪽)에서 펼쳐진다. 움직임 줄이기면 옅게만 나타난다.
                    'origin-bottom-left transition-[opacity,scale] duration-300 ease-out starting:scale-90 starting:opacity-0 motion-reduce:transition-opacity motion-reduce:starting:scale-100',
                  ].join(' ')}
                >
                  {lock.message}
                  <span
                    aria-hidden
                    className="absolute -bottom-1.5 left-9.5 size-3 rotate-45 border-r border-b border-ink/10 bg-surface"
                  />
                </p>
              ) : null}
              <NavLink
                to={tab.to}
                end={tab.end}
                data-locked={lock ? '' : undefined}
                onClick={(event) => {
                  if (!lock) return
                  event.preventDefault()
                  setNotice((prev) => ({
                    to: tab.to,
                    count: (prev?.count ?? 0) + 1,
                  }))
                }}
                className={({ isActive }) =>
                  [
                    'flex h-18 w-22 flex-col items-center justify-center gap-1 rounded-card text-caption text-ink',
                    // 포커스 테두리도 ink 라서 연한 탭바 배경 위에서 3:1 을 넘는다
                    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink',
                    isActive ? `${t.active} font-bold` : 'font-normal',
                  ].join(' ')
                }
              >
                <span className="relative">
                  <Icon name={tab.icon} />
                  {lock ? (
                    // 탭바 위에서 잘 보이게 진한 원 안에 흰 자물쇠를 둔다.
                    <span
                      aria-hidden
                      className="absolute -top-1.5 -right-2.5 flex size-4.5 items-center justify-center rounded-full bg-ink text-surface"
                    >
                      <Icon name="lock" size={11} />
                    </span>
                  ) : null}
                </span>
                {tab.label}
                {lock ? <span className="sr-only">, {lock.label}</span> : null}
              </NavLink>
            </div>
          )
        })}
      </nav>
    </div>
  )
}
