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

export type TabLocks = Partial<Record<string, string>>

type TabBarProps = {
  /** 아이(학습, 홈, 대피소, 초록) 또는 보호자(기록, 홈, 대피소, 분홍) */
  role: TabBarRole
  /**
   * 잠긴 탭. 키는 탭 경로(예: /child/learn), 값은 스크린 리더가 탭 이름 뒤에 읽을 까닭이다.
   * 잠긴 탭은 아이콘 오른쪽 위에 자물쇠를 붙인다. 누르면 그대로 그 경로로 가고, 막는 일은 그 화면이 한다.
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
  return (
    // z-30: 화면 안에서 z-index 를 쓴 요소(학습 카드 버튼 z-10, 레벨 진행도 말풍선·정답 시트 z-20)보다 늘 앞에 둔다(#122).
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 mx-auto w-full max-w-app px-gutter pb-[calc(30px+env(safe-area-inset-bottom))]">
      <nav
        aria-label={t.label}
        className={`pointer-events-auto mx-auto flex h-22.5 w-full max-w-83.25 items-center justify-center gap-4 rounded-card shadow-raised ${t.bar}`}
      >
        {tabs[role].map((tab) => {
          const lockedReason = locked?.[tab.to]
          return (
            <NavLink
              key={tab.to}
              to={tab.to}
              end={tab.end}
              data-locked={lockedReason ? '' : undefined}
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
                {lockedReason ? (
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
              {lockedReason ? (
                <span className="sr-only">, {lockedReason}</span>
              ) : null}
            </NavLink>
          )
        })}
      </nav>
    </div>
  )
}
