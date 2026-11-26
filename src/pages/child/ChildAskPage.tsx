import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { useAskToto } from '@/features/ask/api'
import { Bubble } from '@/shared/ui/Bubble'
import { Button } from '@/shared/ui/Button'
import { Icon } from '@/shared/ui/Icon'

const MAX_LENGTH = 100

/** 또또에게 묻기(/child/learn/ask). Figma K-05 위쪽(말풍선, 입력창, 물어보기)을 한 화면으로 뺐다. */
export function ChildAskPage() {
  const [question, setQuestion] = useState('')
  const [asked, setAsked] = useState('')
  const ask = useAskToto()

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const text = question.trim()
    if (!text || ask.isPending) return
    setAsked(text)
    ask.mutate(text)
  }

  return (
    <main className="pt-7.5">
      <div className="flex h-20 items-center gap-3">
        <Link
          to="/child/learn"
          aria-label="훈련으로 돌아가기"
          className="flex size-11 shrink-0 items-center justify-center rounded-full bg-surface-sunken text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        >
          <Icon name="back" size={22} />
        </Link>
        <h1 className="font-display text-heading text-ink">또또에게 묻기</h1>
      </div>

      <Bubble className="mt-2">궁금한 걸 물어봐!</Bubble>

      <form onSubmit={submit} className="mt-4 flex flex-col gap-3">
        <label htmlFor="ask-input" className="sr-only">
          또또에게 물어볼 말
        </label>
        <input
          id="ask-input"
          value={question}
          maxLength={MAX_LENGTH}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="예: 엘리베이터 타도 돼?"
          className="h-14 rounded-input bg-surface-muted px-4 text-label text-ink placeholder:text-ink-muted focus-visible:outline-2 focus-visible:outline-primary-strong"
        />
        <Button type="submit" disabled={!question.trim() || ask.isPending}>
          {ask.isPending ? '또또가 생각 중이에요' : '물어보기'}
        </Button>
      </form>

      <div aria-live="polite" className="mt-6 flex flex-col gap-3">
        {asked ? (
          <p className="ml-auto max-w-[80%] rounded-lg rounded-br-sm bg-info-soft px-4 py-3 text-label text-ink">
            {asked}
          </p>
        ) : null}
        {ask.isError ? (
          <Bubble>지금은 대답하기 어려워요. 조금 뒤에 다시 물어봐요.</Bubble>
        ) : ask.data ? (
          <Bubble
            footer={
              <span className="inline-block rounded-full bg-accent-soft px-2.5 py-0.5 text-caption text-ink">
                {ask.data.sources.length > 0
                  ? `근거: ${ask.data.sources.join(', ')}`
                  : '근거: 없음'}
              </span>
            }
          >
            {ask.data.answer}
          </Bubble>
        ) : null}
      </div>

      <p className="mt-8 text-center text-meta text-ink-muted">
        위험할 때는 또또에게 묻지 말고 119에 전화해요.
      </p>
    </main>
  )
}
