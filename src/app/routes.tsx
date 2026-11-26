import { createBrowserRouter, Outlet, type RouteObject } from 'react-router'
import { NotFoundPage } from '@/app/NotFoundPage'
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
// /child, /guardian 의 element 는 지금 <Outlet /> 이다. 탭 레이아웃(#10)과 경로 보호(#29)를 이 자리에 끼운다.
export const routes: RouteObject[] = [
  {
    path: '/',
    element: <Outlet />,
    errorElement: <RouteErrorPage />,
    children: [
      { index: true, element: <StartPage /> },
      { path: 'login', element: <LoginPage /> },
      { path: 'signup', element: <SignupPage /> },
      { path: 'signup/done', element: <SignupDonePage /> },
      {
        path: 'child',
        element: <Outlet />,
        children: [
          { index: true, element: <ChildHomePage /> },
          { path: 'learn', element: <ChildLearnPage /> },
          { path: 'shelter', element: <ChildShelterPage /> },
        ],
      },
      {
        path: 'guardian',
        element: <Outlet />,
        children: [
          { index: true, element: <GuardianHomePage /> },
          { path: 'history', element: <GuardianHistoryPage /> },
          { path: 'settings', element: <GuardianSettingsPage /> },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]

export const router = createBrowserRouter(routes)
