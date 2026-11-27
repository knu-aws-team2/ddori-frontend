import { useLearningLock } from '@/features/training/use-learning-lock'
import { TabLayout } from '@/shared/ui/TabLayout'

const LEARN_TAB = '/child/learn'
const LEARN_LOCKED = '재난 중이라 잠겨 있어요'

/**
 * 아이 탭 화면의 틀. 재난 중이라 학습이 잠기면 탭바의 학습 탭에 자물쇠를 붙인다.
 * 학습 화면은 잠기면 홈(알림 화면)으로 보내므로(useLearningLock), 누르기 전에 잠긴 것을 보여 준다.
 * 잠겼는지 확인하는 동안(loading)은 붙이지 않는다. 평상시에 자물쇠가 잠깐 비치지 않게 한다.
 */
export function ChildTabLayout() {
  const lock = useLearningLock()
  return (
    <TabLayout
      role="child"
      locked={lock === 'locked' ? { [LEARN_TAB]: LEARN_LOCKED } : undefined}
    />
  )
}
