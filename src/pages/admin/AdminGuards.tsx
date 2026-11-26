import { useState } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router'
import { useSession, type Session } from '@/entities/session'
import { paths } from '@/shared/lib/paths'

/**
 * /admin/** 경로 보호.
 * 관리자(ADMIN) 토큰이 없으면(미로그인, 만료, 다른 역할 포함) /admin/login 으로 보낸다.
 */
export function RequireAdmin() {
  const session = useSession()
  if (!session || session.role !== 'ADMIN') {
    return <Navigate to={paths.adminLogin} replace />
  }
  return <Outlet />
}

/**
 * /admin/login 전용 가드.
 * 이미 관리자로 로그인한 채 들어오면 /admin 으로 보낸다.
 * 이 화면에서 방금 로그인한 경우는 로그인 훅의 이동에 맡긴다.
 */
export function AdminLoginGuest() {
  const session = useSession()
  const location = useLocation()
  const [arrival, setArrival] = useState<{
    key: string
    session: Session | null
  }>({ key: location.key, session })
  let arrivedWith = arrival.session
  if (arrival.key !== location.key) {
    setArrival({ key: location.key, session })
    arrivedWith = session
  }
  if (arrivedWith?.role === 'ADMIN' && session?.role === 'ADMIN') {
    return <Navigate to={paths.adminHome} replace />
  }
  return <Outlet />
}
