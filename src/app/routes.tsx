import { createBrowserRouter, type RouteObject } from 'react-router'
import { AppLayout } from '@/app/AppLayout'
import { NotFoundPage } from '@/app/NotFoundPage'
import { RouteErrorPage } from '@/app/RouteErrorPage'
import { LoginPage } from '@/pages/auth/LoginPage'
import { SignupDonePage } from '@/pages/auth/SignupDonePage'
import { SignupPage } from '@/pages/auth/SignupPage'
import { StartPage } from '@/pages/auth/StartPage'
import { ChildHomePage } from '@/pages/child/ChildHomePage'
import { ChildAskPage } from '@/pages/child/ChildAskPage'
import { ChildLearnPage } from '@/pages/child/ChildLearnPage'
import { ChildLearnSectionPage } from '@/pages/child/ChildLearnSectionPage'
import { ChildLessonPage } from '@/pages/child/ChildLessonPage'
import { ChildShelterPage } from '@/pages/child/ChildShelterPage'
import { GuardianHistoryPage } from '@/pages/guardian/GuardianHistoryPage'
import { GuardianHomePage } from '@/pages/guardian/GuardianHomePage'
import { GuardianShelterPage } from '@/pages/guardian/GuardianShelterPage'
import { GuardianSettingsPage } from '@/pages/guardian/GuardianSettingsPage'
import { TabLayout } from '@/shared/ui/TabLayout'

// 경로는 CLAUDE.md 의 "화면 nodeId" 표를 따른다.
// /child, /guardian 아래는 탭 레이아웃(#10)으로 감싼다. 경로 보호(#29)는 그 바깥에 끼운다.
export const routes: RouteObject[] = [
  {
    path: '/',
    element: <AppLayout />,
    errorElement: <RouteErrorPage />,
    children: [
      {
        // 화면에서 난 오류도 폰 프레임 안에 보이도록 한 단계 안쪽에서 받는다.
        errorElement: <RouteErrorPage />,
        children: [
          { index: true, element: <StartPage /> },
          { path: 'login', element: <LoginPage /> },
          { path: 'signup', element: <SignupPage /> },
          { path: 'signup/done', element: <SignupDonePage /> },
          {
            path: 'child',
            element: <TabLayout role="child" />,
            children: [
              { index: true, element: <ChildHomePage /> },
              { path: 'learn', element: <ChildLearnPage /> },
              { path: 'learn/ask', element: <ChildAskPage /> },
              {
                path: 'learn/sections/:sectionCode',
                element: <ChildLearnSectionPage />,
              },
              { path: 'shelter', element: <ChildShelterPage /> },
            ],
          },
          // 레슨 풀이는 탭바 없이 문제에만 집중한다.
          {
            path: 'child/learn/lessons/:lessonId',
            element: <ChildLessonPage />,
          },
          {
            path: 'guardian',
            element: <TabLayout role="guardian" />,
            children: [
              { index: true, element: <GuardianHomePage /> },
              { path: 'history', element: <GuardianHistoryPage /> },
              { path: 'shelter', element: <GuardianShelterPage /> },
              { path: 'settings', element: <GuardianSettingsPage /> },
            ],
          },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
]

export const router = createBrowserRouter(routes)
