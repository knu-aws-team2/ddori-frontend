import { Outlet } from 'react-router'
import { useNewAlertRedirect } from '@/features/child-alerts/use-new-alert-redirect'

/** /child 아래 모든 화면의 바깥 틀. 새 재난 알림이 오면 어느 화면에서든 홈으로 보낸다. */
export function ChildLayout() {
  useNewAlertRedirect()
  return <Outlet />
}
