import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { useAdminMe } from '@/features/admin-training/api'
import { useLogout } from '@/features/auth/use-logout'
import { paths } from '@/shared/lib/paths'
import { Icon } from '@/shared/ui/Icon'

/**
 * 관리자 전용 PC 웹 프레임.
 * 모바일 AppLayout(390px)과 완전히 분리해 넓은 PC 화면에서 검수 작업을 한다.
 * 아이, 보호자 앱으로 가는 링크는 두지 않는다.
 */
export function AdminLayout() {
  const { pathname } = useLocation()
  const { data: me } = useAdminMe()
  const logout = useLogout()
  const loginId = me?.loginId ?? ''
  const initial = loginId ? loginId[0].toUpperCase() : 'A'
  const isTrainingActive =
    pathname === paths.adminHome || pathname.startsWith('/admin/sections/')

  return (
    <div className="min-h-dvh bg-surface-sunken text-ink">
      <header className="sticky top-0 z-10 border-b border-border bg-surface">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-5">
            <Link
              to={paths.adminHome}
              className="flex shrink-0 items-center gap-2.5 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            >
              <span className="font-display text-heading leading-none text-ink">
                DDORI
              </span>
              <span className="rounded-full bg-info-soft px-2.5 py-1 text-caption font-bold text-info">
                관리자
              </span>
            </Link>

            <span
              aria-hidden
              className="hidden h-5 w-px bg-border sm:inline-block"
            />

            <nav aria-label="관리자 메뉴" className="flex items-center gap-1.5">
              <Link
                to={paths.adminHome}
                aria-current={isTrainingActive ? 'page' : undefined}
                className={[
                  'flex min-h-11 items-center gap-1.5 rounded-sm px-3.5 py-2 text-body-sm font-bold whitespace-nowrap transition-colors',
                  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink',
                  isTrainingActive
                    ? 'bg-surface-sunken text-ink'
                    : 'text-ink-muted hover:bg-surface-muted hover:text-ink',
                ].join(' ')}
              >
                <Icon name="learn" size={16} />
                훈련 관리
              </Link>

              <NavLink
                to={paths.adminMockAlerts}
                className={({ isActive }) =>
                  [
                    'flex min-h-11 items-center gap-1.5 rounded-sm px-3.5 py-2 text-body-sm font-bold whitespace-nowrap transition-colors',
                    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink',
                    isActive
                      ? 'bg-surface-sunken text-ink'
                      : 'text-ink-muted hover:bg-surface-muted hover:text-ink',
                  ].join(' ')
                }
              >
                <Icon name="bell" size={16} />
                모의 재난문자
              </NavLink>
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            {loginId ? (
              <div className="hidden items-center gap-2 sm:flex">
                <span
                  aria-hidden
                  className="flex size-7 items-center justify-center rounded-full bg-ink text-caption font-bold text-surface"
                >
                  {initial}
                </span>
                <span className="text-meta font-medium text-ink-muted">
                  {loginId}
                </span>
              </div>
            ) : null}

            <button
              type="button"
              onClick={logout}
              className="flex min-h-11 cursor-pointer items-center justify-center rounded-sm border border-border bg-surface px-3.5 text-meta font-medium text-ink transition-colors hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            >
              로그아웃
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <Outlet />
      </main>
    </div>
  )
}
