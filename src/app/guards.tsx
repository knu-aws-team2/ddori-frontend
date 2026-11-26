import { useState } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router'
import {
  homePathFor,
  loginPathFor,
  useSession,
  type Role,
  type Session,
} from '@/entities/session'

/**
 * 이 역할만 들어온다. 다른 역할이면 그 역할 화면으로 보낸다.
 * 로그인하지 않았으면(만료, 401 로 지워진 경우 포함) 이 역할의 로그인 화면으로 보낸다.
 * 화면에 있는 동안 토큰이 지워져도 바로 로그인 화면으로 간다.
 */
export function RequireRole({ role }: { role: Role }) {
  const session = useSession()
  if (!session) return <Navigate to={loginPathFor(role)} replace />
  if (session.role !== role) {
    return <Navigate to={homePathFor(session.role)} replace />
  }
  return <Outlet />
}

/**
 * 시작, 로그인, 가입 화면. 로그인한 채로 들어오면 자기 역할 화면으로 보낸다.
 * 이 화면에서 로그인하거나 가입한 경우는 보내지 않는다. 그때 갈 곳(역할 화면, 가입 완료)은 로그인, 가입 훅이 정한다.
 * 그래서 화면에 들어온 때(location.key)의 세션을 기억해 둔다.
 */
export function GuestOnly() {
  const session = useSession()
  const location = useLocation()
  const [arrival, setArrival] = useState<{
    key: string
    session: Session | null
  }>({ key: location.key, session })
  let arrivedWith = arrival.session
  if (arrival.key !== location.key) {
    // 렌더링 중에 이전 값을 바꾸는 React 의 "이전 렌더의 값 기억" 방식이다.
    setArrival({ key: location.key, session })
    arrivedWith = session
  }
  if (arrivedWith && session) {
    return <Navigate to={homePathFor(session.role)} replace />
  }
  return <Outlet />
}
