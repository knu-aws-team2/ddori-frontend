import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import {
  charCount,
  type DraftErrors,
  hasDraftErrors,
  LIMITS,
  type QuestionDraft,
  trimDraft,
  validateDraft,
} from '@/features/admin-training/review'
import { Icon } from '@/shared/ui/Icon'
import { button, field, focusRing } from '@/pages/admin/new-lesson/styles'

type CandidateEditorProps = {
  draft: QuestionDraft
  /** 다른 후보의 문제 문장. 같은 문장이면 저장에서 거절되므로 미리 막는다 */
  otherQuestions: readonly string[]
  onCancel: () => void
  onSave: (draft: QuestionDraft) => void
}

function Counter({
  value,
  limit,
  className = '',
}: {
  value: string
  limit: number
  className?: string
}) {
  const count = charCount(value.trim())
  return (
    <span
      className={`text-caption tabular-nums ${className} ${
        count > limit ? 'font-bold text-danger-strong' : 'text-ink-muted'
      }`}
    >
      {count}/{limit}
    </span>
  )
}

function ErrorText({ id, message }: { id: string; message?: string }) {
  if (!message) return null
  return (
    <p id={id} className="text-caption font-medium text-danger-strong">
      {message}
    </p>
  )
}

const OX_LABEL = { O: 'O, 맞아요', X: 'X, 아니에요' } as const

/**
 * 후보 문제 고치기. 문제, 보기, 정답, 해설을 고친다.
 * 근거 원문은 원문 파일과 대조하므로 고칠 수 없다.
 */
export function CandidateEditor({
  draft,
  otherQuestions,
  onCancel,
  onSave,
}: CandidateEditorProps) {
  const id = useId()
  const formRef = useRef<HTMLFormElement>(null)
  const questionRef = useRef<HTMLTextAreaElement>(null)
  const [question, setQuestion] = useState(draft.question)
  const [options, setOptions] = useState(draft.options)
  const [answerIndex, setAnswerIndex] = useState(() =>
    draft.type === 'ORDERING' ? -1 : draft.options.indexOf(draft.answer[0]),
  )
  const [explanation, setExplanation] = useState(draft.explanation)
  const [errors, setErrors] = useState<DraftErrors | null>(null)

  // 고치기를 열면 문제 칸으로 바로 간다.
  useEffect(() => {
    questionRef.current?.focus()
    formRef.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' })
  }, [])

  function current(): QuestionDraft {
    const answer =
      draft.type === 'ORDERING'
        ? options
        : answerIndex >= 0 && answerIndex < options.length
          ? [options[answerIndex]]
          : []
    return trimDraft({ ...draft, question, options, answer, explanation })
  }

  // 한 번 저장을 눌러 오류를 본 뒤에는 고칠 때마다 다시 검사한다.
  const liveErrors = errors
    ? validateDraft(current(), otherQuestions)
    : ({} as DraftErrors)

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const next = current()
    const found = validateDraft(next, otherQuestions)
    if (hasDraftErrors(found)) {
      setErrors(found)
      // 다음 그림이 그려진 뒤 첫 번째 잘못된 칸으로 간다.
      requestAnimationFrame(() => {
        formRef.current
          ?.querySelector<HTMLElement>('[aria-invalid="true"]')
          ?.focus()
      })
      return
    }
    const unchanged = JSON.stringify(next) === JSON.stringify(draft)
    if (unchanged) onCancel()
    else onSave(next)
  }

  function setOption(index: number, value: string) {
    setOptions((prev) => prev.map((o, i) => (i === index ? value : o)))
  }

  function move(index: number, delta: -1 | 1) {
    setOptions((prev) => {
      const target = index + delta
      if (target < 0 || target >= prev.length) return prev
      const next = [...prev]
      ;[next[index], next[target]] = [next[target], next[index]]
      return next
    })
  }

  const questionErrorId = `${id}-question-error`
  const choicesErrorId = `${id}-choices-error`
  const explanationErrorId = `${id}-explanation-error`
  const optionsLabel =
    draft.type === 'ORDERING'
      ? '올바른 순서'
      : draft.type === 'OX'
        ? '정답'
        : '보기와 정답'

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={handleSubmit}
      aria-label="문제 고치기"
      className="flex scroll-mt-24 flex-col gap-4"
    >
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between">
          <label
            htmlFor={`${id}-question`}
            className="text-meta font-bold text-ink"
          >
            문제
          </label>
          <Counter value={question} limit={LIMITS.question} />
        </div>
        <textarea
          ref={questionRef}
          id={`${id}-question`}
          rows={2}
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          aria-invalid={liveErrors.question ? true : undefined}
          aria-describedby={liveErrors.question ? questionErrorId : undefined}
          className={`${field.base} resize-y py-2.5 leading-relaxed ${
            liveErrors.question ? field.invalid : field.ok
          }`}
        />
        <ErrorText id={questionErrorId} message={liveErrors.question} />
      </div>

      <fieldset
        className="flex flex-col gap-2"
        aria-describedby={liveErrors.choices ? choicesErrorId : undefined}
      >
        <legend className="mb-1.5 text-meta font-bold text-ink">
          {optionsLabel}
        </legend>

        {draft.type === 'OX' ? (
          <div className="flex gap-2">
            {(['O', 'X'] as const).map((option, index) => (
              <label
                key={option}
                className={[
                  'flex h-11 min-w-28 cursor-pointer items-center gap-2 rounded-sm border px-4 text-body-sm font-bold transition-colors',
                  'has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink',
                  answerIndex === index
                    ? 'border-primary bg-primary-soft text-ink'
                    : 'border-border bg-surface text-ink-muted hover:bg-surface-muted',
                ].join(' ')}
              >
                <input
                  type="radio"
                  name={`${id}-answer`}
                  checked={answerIndex === index}
                  onChange={() => setAnswerIndex(index)}
                  aria-label={`정답 ${OX_LABEL[option]}`}
                  className="size-4 accent-primary-strong"
                />
                {option}
              </label>
            ))}
          </div>
        ) : (
          options.map((option, index) => {
            const optionError = liveErrors.options?.[index]
            const errorId = `${id}-option-${index}-error`
            const label =
              draft.type === 'ORDERING'
                ? `${index + 1}번째 단계`
                : `${index + 1}번 보기`
            return (
              <div key={index} className="flex flex-col gap-1">
                <div className="flex items-center gap-2">
                  {draft.type === 'ORDERING' ? (
                    <span
                      aria-hidden
                      className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-caption font-bold text-ink tabular-nums"
                    >
                      {index + 1}
                    </span>
                  ) : (
                    <input
                      type="radio"
                      name={`${id}-answer`}
                      checked={answerIndex === index}
                      onChange={() => setAnswerIndex(index)}
                      aria-label={`${index + 1}번 보기를 정답으로`}
                      className={`size-4 shrink-0 cursor-pointer accent-primary-strong ${focusRing}`}
                    />
                  )}
                  <input
                    type="text"
                    value={option}
                    onChange={(event) => setOption(index, event.target.value)}
                    aria-label={label}
                    aria-invalid={optionError ? true : undefined}
                    aria-describedby={optionError ? errorId : undefined}
                    className={`${field.base} h-10 ${
                      optionError ? field.invalid : field.ok
                    }`}
                  />
                  <Counter
                    value={option}
                    limit={LIMITS.option}
                    className="w-11 shrink-0 text-right"
                  />
                  {draft.type === 'ORDERING' ? (
                    <div className="flex shrink-0 gap-1">
                      <button
                        type="button"
                        onClick={() => move(index, -1)}
                        disabled={index === 0}
                        aria-label={`${label}를 위로`}
                        className={`${button.outline} size-10 px-0`}
                      >
                        <Icon name="back" size={16} className="rotate-90" />
                      </button>
                      <button
                        type="button"
                        onClick={() => move(index, 1)}
                        disabled={index === options.length - 1}
                        aria-label={`${label}를 아래로`}
                        className={`${button.outline} size-10 px-0`}
                      >
                        <Icon name="back" size={16} className="-rotate-90" />
                      </button>
                    </div>
                  ) : answerIndex === index ? (
                    <span className="shrink-0 rounded-full bg-primary px-2 py-0.5 text-caption font-bold text-ink">
                      정답
                    </span>
                  ) : (
                    <span aria-hidden className="w-10.5 shrink-0" />
                  )}
                </div>
                <ErrorText id={errorId} message={optionError} />
              </div>
            )
          })
        )}
        <ErrorText id={choicesErrorId} message={liveErrors.choices} />
      </fieldset>

      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between">
          <label
            htmlFor={`${id}-explanation`}
            className="text-meta font-bold text-ink"
          >
            해설
          </label>
          <Counter value={explanation} limit={LIMITS.explanation} />
        </div>
        <textarea
          id={`${id}-explanation`}
          rows={2}
          value={explanation}
          onChange={(event) => setExplanation(event.target.value)}
          aria-invalid={liveErrors.explanation ? true : undefined}
          aria-describedby={
            liveErrors.explanation ? explanationErrorId : undefined
          }
          className={`${field.base} resize-y py-2.5 leading-relaxed ${
            liveErrors.explanation ? field.invalid : field.ok
          }`}
        />
        <ErrorText id={explanationErrorId} message={liveErrors.explanation} />
      </div>

      <p className="flex items-start gap-1.5 text-caption text-ink-muted">
        <Icon name="info" size={14} className="mt-0.5" />
        근거 원문은 고칠 수 없어요. 저장할 때 서버가 원문과 다시 대조해요.
      </p>

      <div className="flex justify-end gap-2 border-t border-surface-sunken pt-4">
        <button type="button" onClick={onCancel} className={button.outline}>
          취소
        </button>
        <button type="submit" className={button.accept}>
          고친 내용 적용
        </button>
      </div>
    </form>
  )
}
