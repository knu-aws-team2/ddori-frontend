import { createBrowserRouter, Outlet, type RouteObject } from 'react-router'
import { HomePage } from '@/app/HomePage'
import { NotFoundPage } from '@/app/NotFoundPage'
import { RouteErrorPage } from '@/app/RouteErrorPage'
import { AdminHomePage } from '@/pages/admin/AdminHomePage'
import { ChildHomePage } from '@/pages/child/ChildHomePage'
import { GuardianHomePage } from '@/pages/guardian/GuardianHomePage'

export const routes: RouteObject[] = [
  {
    path: '/',
    element: <Outlet />,
    errorElement: <RouteErrorPage />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'child', element: <ChildHomePage /> },
      { path: 'guardian', element: <GuardianHomePage /> },
      { path: 'admin', element: <AdminHomePage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]

export const router = createBrowserRouter(routes)
