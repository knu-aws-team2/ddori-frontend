import { createBrowserRouter, type RouteObject } from 'react-router'
import { AppLayout } from '@/app/AppLayout'
import { GuestOnly, RequireRole } from '@/app/guards'
import { NotFoundPage } from '@/app/NotFoundPage'
import { RootLayout } from '@/app/RootLayout'
import { RouteErrorPage } from '@/app/RouteErrorPage'
import { AdminLoginGuest, RequireAdmin } from '@/pages/admin/AdminGuards'
import {
  AdminChunkBoundary,
  AdminLayout,
  AdminLoginPage,
  AdminMockAlertsPage,
  AdminNewLessonPage,
  AdminNotFoundPage,
  AdminSectionsPage,
} from '@/pages/admin/AdminLazyPages'
import { LoginPage } from '@/pages/auth/LoginPage'
import { SignupDonePage } from '@/pages/auth/SignupDonePage'
import { SignupPage } from '@/pages/auth/SignupPage'
import { StartPage } from '@/pages/auth/StartPage'
import { ChildAskPage } from '@/pages/child/ChildAskPage'
import { ChildHomePage } from '@/pages/child/ChildHomePage'
import { ChildLayout } from '@/pages/child/ChildLayout'
import { ChildLearnPage } from '@/pages/child/ChildLearnPage'
import { ChildLearnSectionPage } from '@/pages/child/ChildLearnSectionPage'
import { ChildLessonPage } from '@/pages/child/ChildLessonPage'
import { ChildSettingsPage } from '@/pages/child/ChildSettingsPage'
import { ChildShelterPage } from '@/pages/child/ChildShelterPage'
import { ChildTabLayout } from '@/pages/child/ChildTabLayout'
import { GuardianHistoryPage } from '@/pages/guardian/GuardianHistoryPage'
import { GuardianHomePage } from '@/pages/guardian/GuardianHomePage'
import { GuardianShelterPage } from '@/pages/guardian/GuardianShelterPage'
import { GuardianSettingsPage } from '@/pages/guardian/GuardianSettingsPage'
import { TabLayout } from '@/shared/ui/TabLayout'

// 경로는 CLAUDE.md 의 "화면 nodeId" 표를 따른다.
// RootLayout(토큰, 403 처리) → AppLayout(폰 프레임) 또는 /admin(PC 웹) → 경로 보호 → 화면 순서로 감싼다.
// /child, /guardian 아래 없는 경로도 경로 보호를 거친 뒤 404 를 보여 준다.
export const routes: RouteObject[] = [
  {
    path: '/',
    element: <RootLayout />,
    errorElement: <RouteErrorPage />,
    children: [
      {
        path: 'admin',
        element: <AdminChunkBoundary />,
        errorElement: <RouteErrorPage />,
        children: [
          {
            element: <AdminLoginGuest />,
            children: [{ path: 'login', element: <AdminLoginPage /> }],
          },
          {
            element: <RequireAdmin />,
            children: [
              {
                element: <AdminLayout />,
                children: [
                  { index: true, element: <AdminSectionsPage /> },
                  { path: 'mock-alerts', element: <AdminMockAlertsPage /> },
                  {
                    path: 'sections/:sectionId/new-lesson',
                    element: <AdminNewLessonPage />,
                  },
                  { path: '*', element: <AdminNotFoundPage /> },
                ],
              },
            ],
          },
        ],
      },
      {
        element: <AppLayout />,
        children: [
          {
            // 화면에서 난 오류도 폰 프레임 안에 보이도록 한 단계 안쪽에서 받는다.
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
                  {
                    element: <ChildLayout />,
                    children: [
                      {
                        element: <ChildTabLayout />,
                        children: [
                          { index: true, element: <ChildHomePage /> },
                          { path: 'learn', element: <ChildLearnPage /> },
                          { path: 'learn/ask', element: <ChildAskPage /> },
                          {
                            path: 'learn/sections/:sectionCode',
                            element: <ChildLearnSectionPage />,
                          },
                          { path: 'shelter', element: <ChildShelterPage /> },
                          { path: 'settings', element: <ChildSettingsPage /> },
                          { path: '*', element: <NotFoundPage /> },
                        ],
                      },
                      // 레슨 풀이는 탭바 없이 문제에만 집중한다.
                      {
                        path: 'learn/lessons/:lessonId',
                        element: <ChildLessonPage />,
                      },
                    ],
                  },
                ],
              },
              {
                path: 'guardian',
                element: <RequireRole role="GUARDIAN" />,
                children: [
                  {
                    element: <TabLayout role="guardian" />,
                    children: [
                      { index: true, element: <GuardianHomePage /> },
                      { path: 'history', element: <GuardianHistoryPage /> },
                      { path: 'shelter', element: <GuardianShelterPage /> },
                      { path: 'settings', element: <GuardianSettingsPage /> },
                      { path: '*', element: <NotFoundPage /> },
                    ],
                  },
                ],
              },
              { path: '*', element: <NotFoundPage /> },
            ],
          },
        ],
      },
    ],
  },
]

export const router = createBrowserRouter(routes)
