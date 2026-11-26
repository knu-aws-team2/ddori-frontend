import { lazy, Suspense } from 'react'
import { Outlet } from 'react-router'

// 관리자 화면은 PC 웹 전용이며, 일반 아이·보호자 초기 번들에 포함되지 않게 지연 로딩한다.
export const AdminLayout = lazy(() =>
  import('@/pages/admin/AdminLayout').then((m) => ({ default: m.AdminLayout })),
)
export const AdminLoginPage = lazy(() =>
  import('@/pages/admin/AdminLoginPage').then((m) => ({
    default: m.AdminLoginPage,
  })),
)
export const AdminSectionsPage = lazy(() =>
  import('@/pages/admin/AdminSectionsPage').then((m) => ({
    default: m.AdminSectionsPage,
  })),
)
export const AdminNewLessonPlaceholderPage = lazy(() =>
  import('@/pages/admin/AdminNewLessonPlaceholderPage').then((m) => ({
    default: m.AdminNewLessonPlaceholderPage,
  })),
)
export const AdminMockAlertsPage = lazy(() =>
  import('@/pages/admin/AdminMockAlertsPage').then((m) => ({
    default: m.AdminMockAlertsPage,
  })),
)
export const AdminNotFoundPage = lazy(() =>
  import('@/pages/admin/AdminNotFoundPage').then((m) => ({
    default: m.AdminNotFoundPage,
  })),
)

export function AdminChunkBoundary() {
  return (
    <Suspense
      fallback={
        <div
          role="status"
          className="flex min-h-dvh items-center justify-center bg-surface-sunken text-body-sm text-ink-muted"
        >
          관리자 화면을 불러오고 있어요
        </div>
      }
    >
      <Outlet />
    </Suspense>
  )
}
