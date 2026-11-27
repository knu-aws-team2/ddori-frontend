import { Outlet } from 'react-router'
import { useNewAlertRedirect } from '@/features/child-alerts/use-new-alert-redirect'
import { useWarmAlertImages } from '@/features/child-alerts/use-warm-alert-images'

/**
 * /child 아래 모든 화면의 바깥 틀. 새 재난 알림이 오면 어느 화면에서든 홈으로 보낸다.
 * 알림이 왔을 때 그림이 바로 보이도록 알림 화면 그림을 미리 받아 둔다.
 */
export function ChildLayout() {
  useNewAlertRedirect()
  useWarmAlertImages()
  return <Outlet />
}
