import { useState } from 'react'
import type { Question, QuestionType } from '@/entities/training/api'
import { isCorrect } from '@/features/training/lesson-session'
import { Bubble, type TotoMood } from '@/shared/ui/Bubble'
import { Button } from '@/shared/ui/Button'
import { Icon } from '@/shared/ui/Icon'

type QuestionCardProps = {
  question: Question
  /** 낸 답. 답하기 전이면 null */
  picked: string[] | null
  onAnswer: (picked: string[]) => void
  /** 처음에 틀려서 다시 푸는 문제면 true */
  retry?: boolean
}

type Mark = 'idle' | 'correct' | 'wrong' | 'dim'

function markOf(
  option: string,
  question: Question,
  picked: string[] | null,
): Mark {
  if (!picked) return 'idle'
  const isAnswer = (question.answer ?? []).includes(option)
  if (isAnswer) return 'correct'
  if (picked.includes(option)) return 'wrong'
  return 'dim'
}

const markClass: Record<Mark, string> = {
  idle: 'bg-surface text-ink shadow-raised hover:bg-primary-subtle',
  correct: 'bg-success-soft text-ink outline-3 outline-success',
  wrong: 'bg-danger-soft text-danger-strong outline-3 outline-danger',
  dim: 'bg-surface text-ink-muted shadow-raised',
}

// 누르면 살짝 작아진다. scale 은 transform 과 따로 움직여서 아래 pop, shake 와 겹쳐도 된다.
const optionBase = [
  'flex w-full items-center justify-center gap-2 rounded-lg font-display',
  'transition-[scale,background-color] duration-150 ease-snappy',
  'focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ink',
  'enabled:cursor-pointer enabled:active:scale-[0.97] disabled:cursor-default',
].join(' ')

/** 답한 순간 고른 보기만 움직인다. 맞히면 pop, 틀리면 shake. 정답 표시만 켜진 보기는 움직이지 않는다. */
function reactionClass(
  mark: Mark,
  option: string,
  picked: string[] | null,
): string {
  if (!picked?.includes(option)) return ''
  if (mark === 'correct') return 'animate-option-pop motion-reduce:animate-none'
  if (mark === 'wrong') return 'animate-option-shake motion-reduce:animate-none'
  return ''
}

function MarkIcon({ mark }: { mark: Mark }) {
  if (mark === 'correct')
    return <Icon name="check" size={22} label="정답" className="text-ink" />
  if (mark === 'wrong')
    return (
      <Icon
        name="close"
        size={22}
        label="내가 고른 답"
        className="text-danger"
      />
    )
  return null
}

function OxOptions({ question, picked, onAnswer }: QuestionCardProps) {
  const options = question.options ?? []
  return (
    <div className="grid grid-cols-2 gap-3">
      {options.map((option) => {
        const mark = markOf(option, question, picked)
        return (
          <button
            key={option}
            type="button"
            disabled={picked !== null}
            onClick={() => onAnswer([option])}
            aria-label={option === 'O' ? 'O, 맞아요' : 'X, 아니에요'}
            className={`${optionBase} ${markClass[mark]} ${reactionClass(mark, option, picked)} h-36 flex-col rounded-card`}
          >
            <span
              aria-hidden
              className={`text-[64px] leading-none ${
                mark === 'idle'
                  ? option === 'O'
                    ? 'text-primary-strong'
                    : 'text-danger'
                  : ''
              }`}
            >
              {option}
            </span>
            <MarkIcon mark={mark} />
          </button>
        )
      })}
    </div>
  )
}

function ChoiceOptions({ question, picked, onAnswer }: QuestionCardProps) {
  const options = question.options ?? []
  return (
    <div className="flex flex-col gap-3">
      {options.map((option) => {
        const mark = markOf(option, question, picked)
        return (
          <button
            key={option}
            type="button"
            disabled={picked !== null}
            onClick={() => onAnswer([option])}
            className={`${optionBase} ${markClass[mark]} ${reactionClass(mark, option, picked)} min-h-16 px-5 py-3 text-title-sm`}
          >
            <span className="flex-1 text-left">{option}</span>
            <MarkIcon mark={mark} />
          </button>
        )
      })}
    </div>
  )
}

function OrderingOptions({ question, picked, onAnswer }: QuestionCardProps) {
  const options = question.options ?? []
  const answer = question.answer ?? []
  const [order, setOrder] = useState<string[]>([])
  const shown = picked ?? order
  const remaining = options.filter((o) => !shown.includes(o))

  const toggle = (option: string) =>
    setOrder((prev) =>
      prev.includes(option)
        ? prev.filter((o) => o !== option)
        : [...prev, option],
    )

  return (
    <div className="flex flex-col gap-5">
      {/* 고른 순서. Figma Step/행동카드(48:137) 모양을 쓴다 */}
      <ol aria-label="내가 정한 순서" className="flex flex-col gap-2.5">
        {options.map((_, i) => {
          const option = shown[i]
          const right = picked ? answer[i] === option : null
          const filled = option !== undefined
          return (
            <li key={i}>
              <button
                type="button"
                disabled={!filled || picked !== null}
                onClick={() => filled && toggle(option)}
                aria-label={
                  filled
                    ? `${i + 1}번째 ${option}, 눌러서 빼기`
                    : `${i + 1}번째 빈칸`
                }
                className={[
                  'flex h-15.5 w-full items-center gap-3 rounded-lg px-3.5 text-left font-display text-title-sm',
                  'focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ink enabled:cursor-pointer',
                  !filled
                    ? 'border-2 border-dashed border-border text-ink-muted'
                    : right === false
                      ? 'bg-danger-soft text-danger-strong'
                      : right
                        ? 'bg-primary-soft text-ink'
                        : 'bg-accent-soft text-ink',
                ].join(' ')}
              >
                <span
                  className={`flex size-8.5 shrink-0 items-center justify-center rounded-full ${
                    filled
                      ? right
                        ? 'bg-primary text-surface'
                        : 'bg-accent'
                      : 'bg-surface-sunken'
                  }`}
                >
                  {right ? <Icon name="check" size={18} /> : i + 1}
                </span>
                <span className="flex-1">{option ?? '여기에 놓아요'}</span>
              </button>
            </li>
          )
        })}
      </ol>

      {picked ? null : (
        <>
          <div className="flex flex-wrap justify-center gap-2.5">
            {remaining.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => toggle(option)}
                className={`${optionBase} ${markClass.idle} h-12 rounded-md px-4 text-card-title`}
              >
                {option}
              </button>
            ))}
          </div>
          <Button
            disabled={order.length < options.length}
            onClick={() => onAnswer(order)}
          >
            확인하기
          </Button>
        </>
      )}
    </div>
  )
}

const hint: Record<QuestionType, string> = {
  OX: '맞으면 O, 틀리면 X를 골라요',
  MULTIPLE_CHOICE: '알맞은 답을 하나 골라요',
  ORDERING: '먼저 할 일부터 차례로 눌러요',
}

/** 문제 하나. 또또가 묻고(Bubble), 아래에 유형별 보기가 나온다. */
export function QuestionCard(props: QuestionCardProps) {
  const { question, picked } = props
  const type: QuestionType = question.type ?? 'MULTIPLE_CHOICE'
  const mood: TotoMood = !picked
    ? 'idle'
    : isCorrect(question, picked)
      ? 'cheer'
      : 'oops'
  // 문제마다 key 가 바뀌어 새로 그려지므로, 새 문제가 나올 때마다 옆에서 들어온다.
  return (
    <section
      aria-labelledby="question-text"
      className="flex animate-question-in flex-col gap-6 motion-reduce:animate-none"
    >
      <Bubble
        mood={mood}
        footer={
          props.retry ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2.5 py-0.5 text-body-sm text-ink">
              <Icon name="retry" size={14} />
              아까 틀린 문제예요. 다시 해 봐요!
            </span>
          ) : null
        }
      >
        <p id="question-text" className="text-section leading-snug">
          {question.question}
        </p>
      </Bubble>
      <p className="-mt-3 text-center text-body-sm text-ink-muted">
        {hint[type]}
      </p>
      {type === 'OX' ? (
        <OxOptions {...props} />
      ) : type === 'ORDERING' ? (
        <OrderingOptions {...props} />
      ) : (
        <ChoiceOptions {...props} />
      )}
    </section>
  )
}
