import { createBrowserRouter, type RouteObject } from 'react-router'
import { GuestOnly, RequireRole } from '@/app/guards'
import { NotFoundPage } from '@/app/NotFoundPage'
import { RootLayout } from '@/app/RootLayout'
import { RouteErrorPage } from '@/app/RouteErrorPage'
import { LoginPage } from '@/pages/auth/LoginPage'
import { SignupDonePage } from '@/pages/auth/SignupDonePage'
import { SignupPage } from '@/pages/auth/SignupPage'
import { StartPage } from '@/pages/auth/StartPage'
import { ChildHomePage } from '@/pages/child/ChildHomePage'
import { ChildLearnPage } from '@/pages/child/ChildLearnPage'
import { ChildShelterPage } from '@/pages/child/ChildShelterPage'
import { GuardianHistoryPage } from '@/pages/guardian/GuardianHistoryPage'
import { GuardianHomePage } from '@/pages/guardian/GuardianHomePage'
import { GuardianSettingsPage } from '@/pages/guardian/GuardianSettingsPage'

// 경로는 CLAUDE.md 의 "화면 nodeId" 표를 따른다.
// /child, /guardian 의 element 는 경로 보호(RequireRole)다. 탭 레이아웃(#10)은 그 아래에 끼운다.
// /child, /guardian 아래 없는 경로도 경로 보호를 거친 뒤 404 를 보여 준다.
export const routes: RouteObject[] = [
  {
    path: '/',
    element: <RootLayout />,
    errorElement: <RouteErrorPage />,
    children: [
      {
        element: <GuestOnly />,
        children: [
          { index: true, element: <StartPage /> },
          { path: 'login', element: <LoginPage /> },
          { path: 'signup', element: <SignupPage /> },
        ],
      },
      {
        // 가입 직후 아이 연결 코드를 보여 주는 화면이라 보호자만 들어온다.
        path: 'signup/done',
        element: <RequireRole role="GUARDIAN" />,
        children: [{ index: true, element: <SignupDonePage /> }],
      },
      {
        path: 'child',
        element: <RequireRole role="CHILD" />,
        children: [
          { index: true, element: <ChildHomePage /> },
          { path: 'learn', element: <ChildLearnPage /> },
          { path: 'shelter', element: <ChildShelterPage /> },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
      {
        path: 'guardian',
        element: <RequireRole role="GUARDIAN" />,
        children: [
          { index: true, element: <GuardianHomePage /> },
          { path: 'history', element: <GuardianHistoryPage /> },
          { path: 'settings', element: <GuardianSettingsPage /> },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]

export const router = createBrowserRouter(routes)
