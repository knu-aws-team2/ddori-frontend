import { useId, useState } from 'react'
import type { Question } from '@/entities/training/api'
import {
  formatRelevance,
  LESSON_QUESTION_COUNT,
  quoteLines,
  rejectionLabel,
  type ReviewCandidate,
  shuffleForPreview,
  TYPE_LABEL,
} from '@/features/admin-training/review'
import { isCorrect } from '@/features/training/lesson-session'
import { QuestionCard } from '@/features/training/ui/QuestionCard'
import { Icon } from '@/shared/ui/Icon'
import { AdminDialog } from '@/pages/admin/new-lesson/AdminDialog'
import { button, focusRing, pill } from '@/pages/admin/new-lesson/styles'

type PreviewDialogProps = {
  candidate: ReviewCandidate
  /** 수락한 문제면 레슨 안 순서(1부터), 아니면 null */
  slot: number | null
  acceptedCount: number
  onAccept: () => void
  onUnaccept: () => void
  onEdit: () => void
  onClose: () => void
}

function previewOptions(candidate: ReviewCandidate): string[] {
  const { draft } = candidate
  // 순서 맞추기는 아이에게 줄 때 서버가 보기를 섞는다. 미리보기도 섞어서 보여 준다.
  return draft.type === 'ORDERING'
    ? shuffleForPreview(draft.options)
    : draft.options
}

/** 정답, 오답 안내. 아이 화면 AnswerFeedback 과 같은 모양을 폰 틀 안에 붙여 보여 준다. */
function FeedbackPreview({
  correct,
  explanation,
}: {
  correct: boolean
  explanation: string
}) {
  return (
    <section
      role="status"
      aria-live="polite"
      className={`motion-safe:animate-sheet-up flex flex-col gap-2.5 rounded-card px-4.5 py-4 ${
        correct ? 'bg-success-soft' : 'bg-danger-soft'
      }`}
    >
      <div className="flex items-center gap-2.5">
        <span
          className={`flex size-8.5 shrink-0 items-center justify-center rounded-full text-ink ${
            correct ? 'bg-success-muted' : 'bg-danger-muted'
          }`}
        >
          <Icon name={correct ? 'check' : 'close'} size={18} />
        </span>
        <p className="font-display text-[22px] leading-tight text-ink">
          {correct ? '정답이에요!' : '다시 생각해 봐요'}
        </p>
      </div>
      <p className="text-body-sm leading-relaxed text-ink">{explanation}</p>
      {correct ? null : (
        <p className="text-caption text-ink-muted">
          이 문제는 끝에서 한 번 더 나와요.
        </p>
      )}
    </section>
  )
}

/**
 * A-04 아이 화면 미리보기. 학습 탭 문제 컴포넌트(QuestionCard)를 390px 폰 틀에 그대로 띄워
 * 관리자가 직접 눌러 보며 버튼 크기, 줄바꿈, 정답과 해설을 확인한다.
 */
export function PreviewDialog({
  candidate,
  slot,
  acceptedCount,
  onAccept,
  onUnaccept,
  onEdit,
  onClose,
}: PreviewDialogProps) {
  const titleId = useId()
  const { draft } = candidate
  const [attempt, setAttempt] = useState(0)
  const [options, setOptions] = useState(() => previewOptions(candidate))
  const [picked, setPicked] = useState<string[] | null>(null)

  const question: Question = {
    id: candidate.key,
    type: draft.type,
    question: draft.question,
    options,
    answer: draft.answer,
    explanation: draft.explanation,
  }
  const correct = picked !== null && isCorrect(question, picked)
  const accepted = slot !== null
  const slotsFull = acceptedCount >= LESSON_QUESTION_COUNT
  const relevance = formatRelevance(candidate.relevanceScore)
  const percent = Math.round((acceptedCount / LESSON_QUESTION_COUNT) * 100)

  function retry() {
    setAttempt((n) => n + 1)
    setPicked(null)
    setOptions(previewOptions(candidate))
  }

  return (
    <AdminDialog labelledBy={titleId} onClose={onClose} className="max-w-215">
      <div className="flex items-center justify-between gap-4 border-b border-border py-4.5 pr-6 pl-7">
        <div className="flex items-center gap-2.5">
          <h2 id={titleId} className="text-title-sm font-bold text-ink">
            아이 화면 미리보기
          </h2>
          <span className={`${pill} bg-info-soft text-info`}>
            {TYPE_LABEL[draft.type]}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="미리보기 닫기"
          className={`flex size-11 cursor-pointer items-center justify-center rounded-sm bg-surface-sunken text-ink transition-colors hover:bg-surface-idle ${focusRing}`}
        >
          <Icon name="close" size={18} />
        </button>
      </div>

      <div className="flex flex-col items-center gap-7 px-7 pt-6 pb-7 md:flex-row md:items-start">
        {/* 아이 폰 화면 폭(390px) 그대로 보여 준다. */}
        <div className="w-full max-w-app shrink-0 rounded-[34px] border-6 border-ink bg-surface px-5 pt-4.5 pb-5.5">
          <div aria-hidden className="mb-3.5 flex items-center gap-2.5">
            <span className="flex size-8.5 shrink-0 items-center justify-center rounded-full bg-surface-sunken text-ink-muted">
              <Icon name="close" size={16} />
            </span>
            <span className="h-3.5 flex-1 overflow-hidden rounded-full bg-surface-sunken">
              <span
                className="block h-full rounded-full bg-primary"
                style={{ width: `${percent}%` }}
              />
            </span>
            <span className="font-display text-label text-ink-muted tabular-nums">
              {acceptedCount}/{LESSON_QUESTION_COUNT}
            </span>
          </div>

          <div className="flex flex-col gap-4">
            <QuestionCard
              key={attempt}
              question={question}
              picked={picked}
              onAnswer={setPicked}
            />
            {picked ? (
              <FeedbackPreview
                correct={correct}
                explanation={draft.explanation}
              />
            ) : null}
          </div>
        </div>

        <div className="flex w-full min-w-0 flex-1 flex-col gap-4.5">
          <div className="flex flex-col gap-2 rounded-md border border-accent/50 bg-accent-soft/60 px-4 py-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-caption font-bold text-ink">
                근거 원문 ({draft.sourceId})
              </p>
              {relevance ? (
                <span
                  className={`${pill} bg-primary-soft text-ink tabular-nums`}
                >
                  관련도 {relevance}
                </span>
              ) : null}
            </div>
            <blockquote className="flex flex-col gap-1 text-meta leading-relaxed text-ink">
              {quoteLines(draft.sourceQuote).map((line, i) => (
                <p key={i}>&ldquo;{line}&rdquo;</p>
              ))}
            </blockquote>
          </div>

          <div className="flex flex-col items-start gap-3 rounded-md border border-border bg-surface-muted px-4 py-3.5">
            <p className="text-meta font-bold text-ink">
              직접 눌러서 테스트해 볼 수 있어요
            </p>
            <p className="text-caption leading-relaxed text-ink-muted">
              보기를 누르면 아이 화면과 똑같이 정답과 오답 해설이 바로 떠요.
              버튼 크기와 문장 줄바꿈도 함께 확인해요.
            </p>
            <button type="button" onClick={retry} className={button.outline}>
              <Icon name="refresh" size={14} />
              다시 풀어보기
            </button>
          </div>

          {candidate.saveRejection ? (
            <p
              role="alert"
              className="rounded-sm bg-danger-subtle px-3.5 py-2.5 text-meta text-danger-strong"
            >
              저장할 때 거절된 문제예요:{' '}
              {rejectionLabel(candidate.saveRejection.reason)}
            </p>
          ) : null}

          <div className="flex flex-col gap-2.5 pt-3">
            {accepted ? (
              <button
                type="button"
                onClick={onUnaccept}
                className={`${button.quiet} h-12 w-full text-body-sm`}
              >
                수락 취소 ({slot}번 문제)
              </button>
            ) : (
              <button
                type="button"
                onClick={onAccept}
                disabled={slotsFull}
                className={`${button.accept} h-12 w-full text-body-sm`}
              >
                {slotsFull
                  ? '수락 자리가 다 찼어요'
                  : `이 문제 수락하기 (${acceptedCount + 1} / ${LESSON_QUESTION_COUNT})`}
              </button>
            )}
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={onEdit}
                className={`${button.outline} h-11 flex-1`}
              >
                <Icon name="edit" size={14} />
                고치러 가기
              </button>
              <button
                type="button"
                onClick={onClose}
                className={`${button.quiet} h-11 flex-1 font-medium`}
              >
                닫기
              </button>
            </div>
          </div>
        </div>
      </div>
    </AdminDialog>
  )
}
