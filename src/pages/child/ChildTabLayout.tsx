import { useLearningLock } from '@/features/training/use-learning-lock'
import type { TabLocks } from '@/shared/ui/TabBar'
import { TabLayout } from '@/shared/ui/TabLayout'

const LEARN_LOCKED: TabLocks = {
  '/child/learn': {
    label: '재난 중이라 잠겨 있어요',
    message: '재난이 끝나면 다시 배울 수 있어요',
  },
}

/**
 * 아이 탭 화면의 틀. 재난 중이라 학습이 잠기면 탭바의 학습 탭에 자물쇠를 붙인다.
 * 잠긴 학습 탭은 눌러도 옮겨 가지 않고 말풍선으로 까닭을 알려 준다.
 * 학습 화면을 거쳐 홈으로 돌아오면 홈이 새로 그려져 깜빡이고 따라 해요 체크가 사라지기 때문이다.
 * 주소로 바로 열면 학습 화면이 지금처럼 홈으로 보낸다(useLearningLock).
 * 잠겼는지 확인하는 동안(loading)은 붙이지 않는다. 평상시에 자물쇠가 잠깐 비치지 않게 한다.
 */
export function ChildTabLayout() {
  const lock = useLearningLock()
  return (
    <TabLayout
      role="child"
      locked={lock === 'locked' ? LEARN_LOCKED : undefined}
    />
  )
}
