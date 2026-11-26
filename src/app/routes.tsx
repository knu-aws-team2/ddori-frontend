import { createBrowserRouter, type RouteObject } from 'react-router'
import { AppLayout } from '@/app/AppLayout'
import { HomePage } from '@/app/HomePage'
import { NotFoundPage } from '@/app/NotFoundPage'
import { RouteErrorPage } from '@/app/RouteErrorPage'
import { AdminHomePage } from '@/pages/admin/AdminHomePage'
import { ChildHomePage } from '@/pages/child/ChildHomePage'
import { GuardianHomePage } from '@/pages/guardian/GuardianHomePage'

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
          { index: true, element: <HomePage /> },
          { path: 'child', element: <ChildHomePage /> },
          { path: 'guardian', element: <GuardianHomePage /> },
          { path: 'admin', element: <AdminHomePage /> },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
]

export const router = createBrowserRouter(routes)
