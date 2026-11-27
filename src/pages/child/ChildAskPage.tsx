import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react'
import { Link } from 'react-router'
import { type QaSource, useAskToto } from '@/features/ask/api'
import { AskSourcesSheet } from '@/pages/child/AskSourcesSheet'
import {
  hasSourceDetails,
  normalizeSources,
  sourceLabel,
} from '@/pages/child/ask-sources'
import { ErrorCode, isApiError } from '@/shared/api/api-error'
import { Bubble } from '@/shared/ui/Bubble'
import { Button } from '@/shared/ui/Button'
import { Icon } from '@/shared/ui/Icon'

const MAX_LENGTH = 200
const FALLBACK_ANSWER =
  '잘 모르겠어요. 확실하지 않은 내용은 가까운 어른에게 물어봐요.'

/*
 * 말풍선은 꼬리 쪽에서 짧게 커지며 나타난다(#128). @starting-style 은 처음 마운트될 때만 돌아서
 * 질문은 key, 또또 답은 상태마다 bodyKey 를 바꿔 또또 그림은 두고 말풍선 몸통만 다시 마운트한다.
 * 움직임을 줄이는 설정에서는 scale 을 빼고 opacity 만 남긴다.
 */
const BUBBLE_IN =
  'transition-[opacity,scale] ease-snappy starting:opacity-0 motion-safe:starting:scale-96'
const QUESTION_IN = `origin-bottom-right duration-200 ${BUBBLE_IN}`
const ANSWER_IN = `origin-bottom-left duration-240 ${BUBBLE_IN}`
const THINKING_DOT_DELAYS = [0, 160, 320]

/** 답을 기다리는 동안의 말풍선 내용. 점은 눈으로만 보고, 스크린 리더는 문장을 읽는다 */
function ThinkingDots() {
  return (
    <>
      <span className="sr-only">행동요령을 찾아보고 있어요.</span>
      <span aria-hidden="true" className="flex h-lh items-center gap-1.5">
        {THINKING_DOT_DELAYS.map((delay) => (
          <span
            key={delay}
            className="size-2 rounded-full bg-ink animate-thinking-dot motion-reduce:animate-none"
            style={{ animationDelay: `${delay}ms` }}
          />
        ))}
      </span>
    </>
  )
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

function AskSourcesFooter({
  sources,
  hasDetails,
  onOpenDetails,
}: {
  sources: QaSource[]
  hasDetails: boolean
  onOpenDetails: () => void
}) {
  if (sources.length === 0) {
    return (
      <span className="inline-block rounded-full bg-accent-soft px-2.5 py-0.5 text-caption text-ink">
        근거: 없음
      </span>
    )
  }

  const labels = sources.map(sourceLabel)

  return (
    <div>
      <span className="inline-block rounded-full bg-accent-soft px-2.5 py-0.5 text-caption text-ink">
        근거: {labels.join(', ')}
      </span>
      {hasDetails ? (
        <div className="mt-1">
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={(event) => {
              // 포인터 클릭이 포커스를 옮기지 않는 브라우저에서도 시트를 닫으면 여기로 돌아온다.
              event.currentTarget.focus({ preventScroll: true })
              onOpenDetails()
            }}
            className="inline-flex min-h-11 cursor-pointer items-center gap-1 text-caption font-medium text-ink-muted underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            근거 자세히 보기
            <Icon name="arrow-right" size={14} />
          </button>
        </div>
      ) : null}
    </div>
  )
}

/** 또또에게 묻기(/child/learn/ask). Figma K-05 위쪽(말풍선, 입력창, 물어보기)을 한 화면으로 뺐다. */
export function ChildAskPage() {
  const [question, setQuestion] = useState('')
  const [asked, setAsked] = useState('')
  // 보낸 질문 수. 같은 문장을 다시 물어도 말풍선이 다시 나타나게 key 로 쓴다
  const [turn, setTurn] = useState(0)
  const [sourcesOpen, setSourcesOpen] = useState(false)
  const responseRef = useRef<HTMLDivElement>(null)
  const ask = useAskToto()

  const sources = ask.data ? normalizeSources(ask.data) : []
  const canOpenSources = hasSourceDetails(sources)

  useEffect(() => {
    if (!ask.data) return
    const el = responseRef.current
    if (!el || typeof el.scrollIntoView !== 'function') return
    const reduceMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    el.scrollIntoView({
      behavior: reduceMotion ? 'auto' : 'smooth',
      block: 'nearest',
    })
  }, [ask.data, turn])

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const text = question.trim()
    if (!text || ask.isPending) return
    setAsked(text)
    setSourcesOpen(false)
    setTurn((n) => n + 1)
    ask.mutate(text, {
      onSuccess: () =>
        setQuestion((current) => (current === question ? '' : current)),
    })
  }

  const response: {
    key: string
    content: ReactNode
    footer?: ReactNode
  } | null = ask.isPending
    ? { key: `pending-${turn}`, content: <ThinkingDots /> }
    : ask.isError
      ? { key: `error-${turn}`, content: askErrorMessage(ask.error) }
      : ask.data
        ? {
            key: `answer-${turn}`,
            content: ask.data.answer?.trim() || FALLBACK_ANSWER,
            footer: (
              <AskSourcesFooter
                sources={sources}
                hasDetails={canOpenSources}
                onOpenDetails={() => setSourcesOpen(true)}
              />
            ),
          }
        : null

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

      <div
        ref={responseRef}
        aria-live="polite"
        className="mt-6 flex scroll-mb-[calc(136px+env(safe-area-inset-bottom))] flex-col gap-3"
      >
        {asked ? (
          <p
            key={turn}
            className={`ml-auto max-w-[80%] rounded-lg rounded-br-sm bg-info-soft px-4 py-3 text-label text-ink ${QUESTION_IN}`}
          >
            {asked}
          </p>
        ) : null}
        {response ? (
          <Bubble
            bodyKey={response.key}
            bodyClassName={ANSWER_IN}
            footer={response.footer}
          >
            {response.content}
          </Bubble>
        ) : null}
      </div>

      <p className="mt-8 text-center text-meta text-ink-muted">
        위험할 때는 또또에게 묻지 말고 119에 전화해요.
      </p>

      {sourcesOpen && !ask.isPending && !ask.isError && canOpenSources ? (
        <AskSourcesSheet
          sources={sources}
          onClose={() => setSourcesOpen(false)}
        />
      ) : null}
    </main>
  )
}
