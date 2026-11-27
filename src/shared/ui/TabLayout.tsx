import type { ReactNode } from 'react'
import { Outlet } from 'react-router'
import { TabBar, type TabBarRole, type TabLocks } from '@/shared/ui/TabBar'

type TabLayoutProps = {
  /** 아래 TabBar 종류 */
  role: TabBarRole
  /** 잠긴 탭(TabBar 의 locked) */
  locked?: TabLocks
  /** 넘기면 Outlet 대신 그린다. 라우트에 연결하면 보통 넘기지 않는다 */
  children?: ReactNode
}

/**
 * 탭이 있는 화면의 레이아웃. 콘텐츠(Outlet)와 아래 고정 TabBar를 그린다.
 * 콘텐츠가 TabBar에 가리지 않도록 아래 여백 120px(TabBar 90 + 아래 30)에
 * 아이폰 홈 바 영역(safe-area)을 더해 둔다.
 *
 * 아직 라우터에 연결하지 않았다(#2 라우트 작업). 연결 예:
 *   { path: 'child', element: <TabLayout role="child" />, children: [
 *       { index: true, element: <ChildHomePage /> },
 *       { path: 'learn', element: <ChildLearnPage /> },
 *       { path: 'shelter', element: <ChildShelterPage /> },
 *   ] }
 */
export function TabLayout({ role, locked, children }: TabLayoutProps) {
  return (
    <>
      <div
        data-tab-content
        className="pb-[calc(120px+env(safe-area-inset-bottom))]"
      >
        {children ?? <Outlet />}
      </div>
      <TabBar role={role} locked={locked} />
    </>
  )
}
