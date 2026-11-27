import { useEffect, useRef } from 'react'
import { Button } from '@/shared/ui/Button'
import { Icon } from '@/shared/ui/Icon'

type AnswerFeedbackProps = {
  correct: boolean
  explanation: string
  /** 틀렸을 때 이 문제가 끝에서 다시 나온다는 안내를 붙인다 */
  willRetry: boolean
  onNext: () => void
}

/** 답을 고른 뒤 아래에서 올라오는 정답, 오답 안내. 화면 아래에 붙는다. */
export function AnswerFeedback({
  correct,
  explanation,
  willRetry,
  onNext,
}: AnswerFeedbackProps) {
  const nextRef = useRef<HTMLButtonElement>(null)

  // 키보드와 스크린 리더 사용자가 바로 "다음"으로 갈 수 있게 한다.
  useEffect(() => {
    nextRef.current?.focus()
  }, [])

  return (
    <div className="fixed inset-x-0 bottom-0 z-20 mx-auto w-full max-w-app">
      <section
        role="status"
        aria-live="polite"
        className={`animate-sheet-up rounded-t-hero px-gutter pt-6 pb-[calc(24px+env(safe-area-inset-bottom))] shadow-raised motion-reduce:animate-none ${
          correct ? 'bg-success-soft' : 'bg-danger-soft'
        }`}
      >
        <div className="flex items-center gap-3">
          <span
            className={`flex size-11 shrink-0 animate-icon-pop items-center justify-center rounded-full motion-reduce:animate-none ${
              correct ? 'bg-success-muted text-ink' : 'bg-danger-muted text-ink'
            }`}
          >
            <Icon name={correct ? 'check' : 'close'} size={26} />
          </span>
          <p className="font-display text-hero leading-tight text-ink">
            {correct ? '정답이에요!' : '다시 생각해 봐요'}
          </p>
        </div>
        <p className="mt-3 text-label leading-relaxed text-ink">
          {explanation}
        </p>
        {!correct && willRetry ? (
          <p className="mt-1 text-body-sm text-ink-muted">
            이 문제는 끝에서 한 번 더 나와요.
          </p>
        ) : null}
        <Button
          ref={nextRef}
          color={correct ? 'green' : 'red'}
          className="mt-5"
          onClick={onNext}
        >
          다음
        </Button>
      </section>
    </div>
  )
}
