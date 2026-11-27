import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { type QaResponse, type QaSource, useAskToto } from '@/features/ask/api'
import { ErrorCode, isApiError } from '@/shared/api/api-error'
import { Bubble } from '@/shared/ui/Bubble'
import { Button } from '@/shared/ui/Button'
import { Icon } from '@/shared/ui/Icon'

const MAX_LENGTH = 200
const FALLBACK_ANSWER =
  '잘 모르겠어요. 확실하지 않은 내용은 가까운 어른에게 물어봐요.'

function safeHttpUrl(url?: string): string | null {
  if (!url) return null
  try {
    const parsed = new URL(url)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
      ? parsed.toString()
      : null
  } catch {
    return null
  }
}

function sourceLabel(source: QaSource): string {
  return source.title?.trim() || source.fileName?.trim() || ''
}

function normalizeSources(data: QaResponse): QaSource[] {
  if (!data.grounded) return []
  return (data.sources ?? []).filter((source) => Boolean(sourceLabel(source)))
}

function askErrorMessage(error: unknown): string {
  if (isApiError(error)) {
    if (error.kind === 'network') {
      return '인터넷이 끊겼어요. 인터넷을 확인하고 다시 물어봐요.'
    }
    if (error.code === ErrorCode.INVALID_INPUT) {
      return error.fieldErrors.question ?? '질문을 다시 확인해 주세요.'
    }
    if (error.code === ErrorCode.QA_UNAVAILABLE) {
      return '지금은 또또가 쉬고 있어요. 조금 뒤에 다시 물어봐요.'
    }
  }
  return '지금은 대답하기 어려워요. 조금 뒤에 다시 물어봐요.'
}

function AskSourcesFooter({ data }: { data: QaResponse }) {
  const sources = normalizeSources(data)
  if (sources.length === 0) {
    return (
      <span className="inline-block rounded-full bg-accent-soft px-2.5 py-0.5 text-caption text-ink">
        근거: 없음
      </span>
    )
  }

  const labels = sources.map(sourceLabel)
  const hasDetails = sources.some(
    (source) =>
      Boolean(safeHttpUrl(source.sourceUrl)) ||
      (source.quotes?.some((quote) => quote.trim().length > 0) ?? false),
  )

  return (
    <div>
      <span className="inline-block rounded-full bg-accent-soft px-2.5 py-0.5 text-caption text-ink">
        근거: {labels.join(', ')}
      </span>
      {hasDetails ? (
        <details className="mt-1">
          <summary className="inline-flex min-h-11 cursor-pointer items-center text-caption font-medium text-ink-muted underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink">
            근거 자세히 보기
          </summary>
          <ul className="mt-1 flex flex-col gap-2">
            {sources.map((source, index) => {
              const label = sourceLabel(source)
              const href = safeHttpUrl(source.sourceUrl)
              const quotes = (source.quotes ?? []).filter(
                (quote) => quote.trim().length > 0,
              )
              return (
                <li
                  key={`${source.fileName ?? label}-${index}`}
                  className="rounded-sm bg-surface/80 px-3 py-2 text-caption text-ink"
                >
                  {href ? (
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-11 items-center font-semibold text-tab-active underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                    >
                      {label}
                    </a>
                  ) : (
                    <p className="font-semibold text-ink">{label}</p>
                  )}
                  {quotes.length > 0 ? (
                    <ul className="mt-1 flex flex-col gap-1 text-ink-muted">
                      {quotes.map((quote, quoteIndex) => (
                        <li key={quoteIndex}>“{quote}”</li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              )
            })}
          </ul>
        </details>
      ) : null}
    </div>
  )
}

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
    ask.mutate(text, {
      onSuccess: () =>
        setQuestion((current) => (current === question ? '' : current)),
    })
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
        {ask.isPending ? (
          <Bubble>행동요령을 찾아보고 있어요.</Bubble>
        ) : ask.isError ? (
          <Bubble>{askErrorMessage(ask.error)}</Bubble>
        ) : ask.data ? (
          <Bubble footer={<AskSourcesFooter data={ask.data} />}>
            {ask.data.answer?.trim() || FALLBACK_ANSWER}
          </Bubble>
        ) : null}
      </div>

      <p className="mt-8 text-center text-meta text-ink-muted">
        위험할 때는 또또에게 묻지 말고 119에 전화해요.
      </p>
    </main>
  )
}
