import {
  LESSON_QUESTION_COUNT,
  rejectionLabel,
  type ReviewCandidate,
  TYPE_LABEL,
} from '@/features/admin-training/review'
import { Icon } from '@/shared/ui/Icon'
import { focusRing, panel, pill } from '@/pages/admin/new-lesson/styles'

type AcceptedPanelProps = {
  accepted: ReviewCandidate[]
  saving: boolean
  /** 저장 실패 안내. 없으면 null */
  saveError: string | null
  onRemove: (key: number) => void
  onShow: (key: number) => void
  onSave: () => void
}

const CRITERIA = [
  '정답이 행동요령 원문과 일치해요',
  '원문에 없는 행동을 지어내지 않았어요',
  '초등학생이 읽기 쉬운 말투예요',
  '위험을 감수하는 행동을 권하지 않아요',
]

/** A-03 오른쪽: 수락한 문제 4자리, 레슨 저장, 검수 기준. */
export function AcceptedPanel({
  accepted,
  saving,
  saveError,
  onRemove,
  onShow,
  onSave,
}: AcceptedPanelProps) {
  const count = accepted.length
  const ready = count === LESSON_QUESTION_COUNT
  const slots = Array.from({ length: LESSON_QUESTION_COUNT }, (_, i) => i)

  return (
    <div className="flex flex-col gap-4 lg:sticky lg:top-24">
      <section
        aria-labelledby="accepted-heading"
        className={`${panel} flex flex-col gap-3.5 p-5`}
      >
        <div className="flex items-center justify-between gap-2">
          <h2 id="accepted-heading" className="text-label font-bold text-ink">
            수락한 문제
          </h2>
          <span
            className={`${pill} tabular-nums ${
              ready ? 'bg-primary text-ink' : 'bg-primary-soft text-ink'
            }`}
          >
            {count} / {LESSON_QUESTION_COUNT} 완료
          </span>
        </div>

        <div aria-hidden className="flex gap-1.5">
          {slots.map((i) => (
            <span
              key={i}
              className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${
                i < count ? 'bg-success' : 'bg-surface-sunken'
              }`}
            />
          ))}
        </div>

        <ol aria-label="레슨 문제 순서" className="flex flex-col gap-2">
          {slots.map((i) => {
            const candidate = accepted[i]
            if (!candidate) {
              return (
                <li
                  key={`empty-${i}`}
                  className="flex items-center gap-2.5 rounded-sm border border-dashed border-border px-3 py-2.5"
                >
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-surface-sunken text-caption font-bold text-ink-subtle tabular-nums">
                    {i + 1}
                  </span>
                  <span className="text-caption text-ink-muted">
                    후보에서 문제를 수락해 주세요
                  </span>
                </li>
              )
            }
            const rejected = candidate.saveRejection
            return (
              <li
                key={candidate.key}
                className={`flex items-center gap-1 rounded-sm border py-1 pr-1 pl-3 ${
                  rejected
                    ? 'border-danger bg-danger-subtle'
                    : 'border-border bg-surface-muted'
                }`}
              >
                <span
                  className={`flex size-6 shrink-0 items-center justify-center rounded-full text-caption font-bold tabular-nums ${
                    rejected ? 'bg-danger text-surface' : 'bg-primary text-ink'
                  }`}
                >
                  {i + 1}
                </span>
                <button
                  type="button"
                  onClick={() => onShow(candidate.key)}
                  className={`flex min-w-0 flex-1 cursor-pointer flex-col items-start rounded-sm px-2 py-1.5 text-left hover:bg-surface ${focusRing}`}
                >
                  <span className="text-caption font-bold text-info">
                    {TYPE_LABEL[candidate.draft.type]}
                  </span>
                  <span className="w-full truncate text-meta font-medium text-ink">
                    {candidate.draft.question}
                  </span>
                  {rejected ? (
                    <span className="text-caption font-medium text-danger-strong">
                      {rejectionLabel(rejected.reason)}
                    </span>
                  ) : null}
                </button>
                <button
                  type="button"
                  onClick={() => onRemove(candidate.key)}
                  aria-label={`${i + 1}번 문제 수락 취소`}
                  className={`flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-sm text-ink-muted transition-colors hover:bg-surface hover:text-ink ${focusRing}`}
                >
                  <Icon name="close" size={16} />
                </button>
              </li>
            )
          })}
        </ol>

        <p className="text-caption leading-relaxed text-ink-muted">
          4개를 모두 수락하면 레슨을 저장할 수 있어요. 후보가 부족하면 위에서
          추가로 만들 수 있어요. 수락한 순서가 레슨 안 문제 순서예요.
        </p>

        {saveError ? (
          <p
            role="alert"
            className="rounded-sm bg-danger-subtle px-3.5 py-2.5 text-meta font-medium text-danger-strong"
          >
            {saveError}
          </p>
        ) : null}

        <button
          type="button"
          onClick={onSave}
          disabled={!ready || saving}
          className={[
            'flex h-12 w-full items-center justify-center rounded-sm text-body-sm font-bold transition-[background-color,transform]',
            focusRing,
            ready
              ? 'cursor-pointer bg-primary text-ink hover:bg-primary-strong active:translate-y-px disabled:cursor-wait disabled:opacity-70'
              : 'cursor-not-allowed bg-surface-sunken text-ink-muted',
          ].join(' ')}
        >
          {saving
            ? '저장하는 중...'
            : `레슨 저장하기 (${count} / ${LESSON_QUESTION_COUNT})`}
        </button>
      </section>

      <section
        aria-labelledby="criteria-heading"
        className={`${panel} flex flex-col gap-2.5 px-5 py-4.5`}
      >
        <h2 id="criteria-heading" className="text-body-sm font-bold text-ink">
          검수 기준
        </h2>
        <ul className="flex flex-col gap-2">
          {CRITERIA.map((text) => (
            <li
              key={text}
              className="flex items-center gap-2 text-meta text-ink"
            >
              <Icon name="check" size={14} className="text-success" />
              {text}
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
