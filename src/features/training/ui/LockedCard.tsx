import { Link } from 'react-router'
import { Icon } from '@/shared/ui/Icon'

/** 재난 중 학습 잠금(K-07). 훈련 대신 홈의 행동 카드로 보낸다. */
export function LockedCard() {
  return (
    <section className="mt-5 flex flex-col items-center rounded-hero bg-surface-muted px-6 py-8 text-center">
      <span className="flex size-16 items-center justify-center rounded-full bg-surface-idle">
        <Icon name="lock" size={32} className="text-ink-muted" />
      </span>
      <p className="mt-4 font-display text-section leading-snug text-ink">
        지금은 홈에서 행동 카드를
        <br />
        먼저 따라 해요!
      </p>
      <p className="mt-2 text-body-sm text-ink-muted">
        재난이 끝나면 훈련을 다시 할 수 있어요.
      </p>
      <Link
        to="/child"
        className="mt-6 flex h-16 w-full items-center justify-center rounded-lg bg-primary font-display text-button text-ink shadow-raised transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink active:translate-y-px"
      >
        홈으로 가기
      </Link>
    </section>
  )
}
