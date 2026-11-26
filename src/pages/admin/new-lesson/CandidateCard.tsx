import type { RejectionReason } from '@/entities/admin/api'
import {
  formatRelevance,
  quoteLines,
  rejectionLabel,
  type QuestionDraft,
  type ReviewCandidate,
  TYPE_LABEL,
} from '@/features/admin-training/review'
import { Icon } from '@/shared/ui/Icon'
import { CandidateEditor } from '@/pages/admin/new-lesson/CandidateEditor'
import { button, pill } from '@/pages/admin/new-lesson/styles'

type CandidateCardProps = {
  candidate: ReviewCandidate
  /** 수락한 문제면 레슨 안 순서(1부터), 아니면 null */
  slot: number | null
  /** 수락 자리 4개가 다 찼으면 true */
  slotsFull: boolean
  editing: boolean
  otherQuestions: readonly string[]
  onAccept: () => void
  onUnaccept: () => void
  onDiscard: () => void
  onEdit: () => void
  onCancelEdit: () => void
  onSaveEdit: (draft: QuestionDraft) => void
  onPreview: () => void
}

const SOURCE_REASONS = new Set<RejectionReason>([
  'SOURCE_QUOTE_NOT_FOUND',
  'SOURCE_QUOTE_TOO_SHORT',
  'SOURCE_QUOTE_METADATA',
  'MIXED_SOURCES',
  'SOURCE_UNKNOWN',
])

function AnswerMark() {
  return (
    <>
      <Icon name="check" size={14} className="text-success" />
      <span className="sr-only">정답</span>
    </>
  )
}

/** 보기와 정답. 순서 맞추기는 올바른 순서대로 번호를 붙여 보여 준다. */
function Choices({ draft }: { draft: QuestionDraft }) {
  if (draft.type === 'ORDERING') {
    return (
      <ol
        aria-label="올바른 순서"
        className="flex flex-wrap items-center gap-2"
      >
        {draft.answer.map((step, i) => (
          <li
            key={`${i}-${step}`}
            className="flex items-center gap-1.5 rounded-sm border border-primary bg-primary-soft py-1.5 pr-3 pl-2 text-meta font-medium text-ink"
          >
            <span
              aria-hidden
              className="flex size-5 shrink-0 items-center justify-center rounded-full bg-success text-[11px] font-bold text-surface tabular-nums"
            >
              {i + 1}
            </span>
            {step}
          </li>
        ))}
      </ol>
    )
  }

  const inline = draft.type === 'OX'
  return (
    <ul
      aria-label="보기"
      className={inline ? 'flex flex-wrap gap-2' : 'flex flex-col gap-2'}
    >
      {draft.options.map((option) => {
        const isAnswer = draft.answer.includes(option)
        return (
          <li
            key={option}
            className={[
              'flex items-center gap-1.5 rounded-sm border px-3 py-2 text-meta',
              inline ? 'min-w-12 justify-center' : '',
              isAnswer
                ? 'border-primary bg-primary-soft font-bold text-ink'
                : 'border-border bg-surface-muted text-ink',
            ].join(' ')}
          >
            {isAnswer ? <AnswerMark /> : null}
            <span className={inline ? '' : 'min-w-0 flex-1'}>{option}</span>
            {isAnswer ? (
              <span
                aria-hidden
                className="rounded-full bg-primary px-1.5 py-px text-[11px] font-bold text-ink"
              >
                정답
              </span>
            ) : null}
          </li>
        )
      })}
    </ul>
  )
}

/** 근거 원문. 관련도 점수는 주제와 얼마나 맞는지일 뿐 정답 여부가 아니라고 함께 알린다. */
export function EvidenceBox({ draft }: { draft: QuestionDraft }) {
  return (
    <div className="flex flex-col gap-1.5 rounded-md border border-accent/50 bg-accent-soft/60 px-3.5 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-caption font-bold text-ink">
          근거 원문 ({draft.sourceId})
        </p>
        <span
          className={`${pill} border border-accent bg-accent-soft font-medium text-ink`}
        >
          <Icon name="info" size={12} />
          주제 일치도 참고 (정답 여부 아님)
        </span>
      </div>
      <blockquote className="flex flex-col gap-1 text-meta leading-relaxed text-ink">
        {quoteLines(draft.sourceQuote).map((line, i) => (
          <p key={i}>&ldquo;{line}&rdquo;</p>
        ))}
      </blockquote>
    </div>
  )
}

/** A-03 문제 후보 카드. 수락, 고치기, 버리기와 아이 화면 미리보기를 한다. */
export function CandidateCard({
  candidate,
  slot,
  slotsFull,
  editing,
  otherQuestions,
  onAccept,
  onUnaccept,
  onDiscard,
  onEdit,
  onCancelEdit,
  onSaveEdit,
  onPreview,
}: CandidateCardProps) {
  const { draft, saveRejection } = candidate
  const headingId = `candidate-${candidate.key}-question`
  const accepted = slot !== null
  const relevance = formatRelevance(candidate.relevanceScore)
  const sourceProblem =
    saveRejection?.reason != null && SOURCE_REASONS.has(saveRejection.reason)

  return (
    <article
      aria-labelledby={headingId}
      className={[
        'flex scroll-mt-24 flex-col gap-3.5 rounded-md border bg-surface px-5.5 pt-5 pb-4.5 transition-colors',
        saveRejection
          ? 'border-danger ring-1 ring-danger'
          : accepted
            ? 'border-success ring-1 ring-success'
            : 'border-border',
      ].join(' ')}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`${pill} bg-info-soft text-info`}>
            {TYPE_LABEL[draft.type]}
          </span>
          <span className={`${pill} bg-surface-sunken font-medium text-ink`}>
            {draft.sourceId}
          </span>
          {relevance ? (
            <span className={`${pill} bg-primary-soft text-ink tabular-nums`}>
              근거 관련도 {relevance}
            </span>
          ) : null}
          {candidate.edited ? (
            <span className={`${pill} bg-accent-soft text-ink`}>
              <Icon name="edit" size={12} />
              고침
            </span>
          ) : null}
        </div>
        {saveRejection ? (
          <span className={`${pill} bg-danger-subtle text-danger-strong`}>
            <Icon name="warning" size={12} />
            저장 검증 실패
          </span>
        ) : accepted ? (
          <span className={`${pill} bg-primary-soft text-ink`}>
            <Icon name="check" size={12} className="text-success" />
            수락됨 ({slot}번)
          </span>
        ) : (
          <span
            className={`${pill} bg-surface-sunken font-medium text-ink-muted`}
          >
            검수 대기
          </span>
        )}
      </div>

      {editing ? (
        <>
          <h3 id={headingId} className="sr-only">
            {draft.question}
          </h3>
          <CandidateEditor
            draft={draft}
            otherQuestions={otherQuestions}
            onCancel={onCancelEdit}
            onSave={onSaveEdit}
          />
        </>
      ) : (
        <>
          <h3
            id={headingId}
            className="text-label leading-6 font-bold text-pretty text-ink"
          >
            {draft.question}
          </h3>
          <Choices draft={draft} />
          <p className="text-meta leading-relaxed text-ink">
            <span className="font-bold">해설</span> {draft.explanation}
          </p>
          <EvidenceBox draft={draft} />

          {saveRejection ? (
            <p
              role="alert"
              className="rounded-sm bg-danger-subtle px-3.5 py-2.5 text-meta text-danger-strong"
            >
              <span className="font-bold">
                저장할 때 거절됐어요: {rejectionLabel(saveRejection.reason)}.
              </span>{' '}
              {sourceProblem
                ? '근거 원문은 고칠 수 없으니 이 문제는 버리고 다른 후보를 수락해 주세요.'
                : '문제를 고치거나 버리고 다시 저장해 주세요.'}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-surface-sunken pt-3.5">
            <button
              type="button"
              onClick={onPreview}
              className={button.preview}
            >
              <Icon name="phone-preview" size={15} />
              아이 화면 미리보기
            </button>
            <div className="flex flex-wrap items-center justify-end gap-2">
              {slotsFull && !accepted ? (
                <span className="text-caption text-ink-muted">
                  수락 자리가 다 찼어요
                </span>
              ) : null}
              <button type="button" onClick={onEdit} className={button.outline}>
                <Icon name="edit" size={14} />
                고치기
              </button>
              <button
                type="button"
                onClick={onDiscard}
                className={button.danger}
              >
                <Icon name="trash" size={14} />
                버리기
              </button>
              {accepted ? (
                <button
                  type="button"
                  onClick={onUnaccept}
                  className={button.quiet}
                >
                  수락 취소
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onAccept}
                  disabled={slotsFull}
                  className={button.accept}
                >
                  수락하기
                </button>
              )}
            </div>
          </div>
        </>
      )}
    </article>
  )
}
