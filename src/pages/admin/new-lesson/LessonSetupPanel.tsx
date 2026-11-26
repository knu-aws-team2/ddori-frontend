import { useState, type RefObject } from 'react'
import type { AdminQuestionType } from '@/entities/admin/api'
import { useTopicSuggestions } from '@/features/admin-training/api'
import {
  type BatchSummary,
  canChangeCount,
  charCount,
  LIMITS,
  MAX_PER_TYPE,
  MAX_TOTAL,
  MIN_TOTAL,
  normalizeForMatch,
  QUESTION_TYPES,
  type QuestionCounts,
  summarizeRejections,
  totalCount,
  TYPE_LABEL,
} from '@/features/admin-training/review'
import { isApiError } from '@/shared/api/api-error'
import { Icon } from '@/shared/ui/Icon'
import {
  button,
  field,
  focusRing,
  panel,
} from '@/pages/admin/new-lesson/styles'

type LessonSetupPanelProps = {
  sectionId: number
  /** 섹션의 재난 묶음 이름(예: 지진). 모르면 null */
  disasterGroup: string | null
  topic: string
  topicError: string | null
  topicRef: RefObject<HTMLInputElement | null>
  onTopicChange: (topic: string) => void
  onPickTopic: (topic: string) => void
  title: string
  titleError: string | null
  titleRef: RefObject<HTMLInputElement | null>
  onTitleChange: (title: string) => void
  counts: QuestionCounts
  onCountChange: (type: AdminQuestionType, delta: 1 | -1) => void
  generating: boolean
  hasCandidates: boolean
  onGenerate: () => void
  generateError: string | null
  lastBatch: BatchSummary | null
}

const SUGGESTION_PREVIEW = 8

function TopicSuggestions({
  sectionId,
  disasterGroup,
  topic,
  disabled,
  onPick,
}: {
  sectionId: number
  disasterGroup: string | null
  topic: string
  disabled: boolean
  onPick: (topic: string) => void
}) {
  const { data, isPending, isPaused, isError, error, refetch } =
    useTopicSuggestions(sectionId)
  const [showAll, setShowAll] = useState(false)

  if (isPending && !isPaused) {
    return (
      <div aria-hidden className="flex flex-wrap gap-2">
        {[120, 96, 140, 110, 128].map((w) => (
          <span
            key={w}
            className="h-7.5 animate-pulse rounded-full bg-surface-sunken"
            style={{ width: w }}
          />
        ))}
        <span className="sr-only">추천 주제를 불러오고 있어요</span>
      </div>
    )
  }

  if (isError || isPaused || !data) {
    const offline = isPaused || (isApiError(error) && error.kind === 'network')
    return (
      <p className="flex flex-wrap items-center gap-2 text-caption text-ink-muted">
        {offline
          ? '인터넷 연결이 없어 추천 주제를 불러오지 못했어요.'
          : '추천 주제를 불러오지 못했어요.'}{' '}
        직접 입력해도 돼요.
        <button
          type="button"
          onClick={() => void refetch()}
          className={`cursor-pointer rounded-sm font-bold text-ink underline underline-offset-2 ${focusRing}`}
        >
          다시 불러오기
        </button>
      </p>
    )
  }

  if (data.length === 0) {
    return (
      <p className="text-caption text-ink-muted">
        이 섹션에 연결된 추천 주제가 없어요. 주제를 직접 입력해 주세요.
      </p>
    )
  }

  // 아직 쓰지 않은 주제를 먼저 보여 준다.
  const sorted = [...data.filter((s) => !s.used), ...data.filter((s) => s.used)]
  const unused = data.length - data.filter((s) => s.used).length
  const shown = showAll ? sorted : sorted.slice(0, SUGGESTION_PREVIEW)
  const selected = normalizeForMatch(topic)

  return (
    <div className="flex flex-col gap-2">
      <p className="text-caption text-ink-muted tabular-nums">
        {disasterGroup ? `${disasterGroup} ` : ''}행동요령 원문 소제목{' '}
        {data.length}개 중 미사용 {unused}개
      </p>
      <ul aria-label="추천 주제" className="flex flex-wrap gap-2">
        {shown.map((suggestion) => {
          const value = suggestion.topic ?? ''
          const isSelected =
            selected !== '' && normalizeForMatch(value) === selected
          return (
            <li key={`${suggestion.sourceId}-${value}`}>
              <button
                type="button"
                disabled={disabled}
                aria-pressed={isSelected}
                onClick={() => onPick(value)}
                className={[
                  'min-h-8 cursor-pointer rounded-full border px-3 py-1 text-caption transition-colors disabled:cursor-not-allowed disabled:opacity-60',
                  focusRing,
                  isSelected
                    ? 'border-ink bg-ink font-bold text-surface'
                    : suggestion.used
                      ? 'border-surface-sunken bg-surface-muted font-medium text-ink-muted hover:border-border'
                      : 'border-border bg-surface-sunken font-medium text-ink hover:bg-surface-idle',
                ].join(' ')}
              >
                {value}
                {suggestion.used ? ' (사용됨)' : ''}
              </button>
            </li>
          )
        })}
        {sorted.length > SUGGESTION_PREVIEW ? (
          <li>
            <button
              type="button"
              onClick={() => setShowAll((v) => !v)}
              aria-expanded={showAll}
              className={`min-h-8 cursor-pointer rounded-full px-3 py-1 text-caption font-bold text-ink underline underline-offset-2 ${focusRing}`}
            >
              {showAll ? '접기' : `전체 보기 (${sorted.length})`}
            </button>
          </li>
        ) : null}
      </ul>
    </div>
  )
}

function Stepper({
  type,
  counts,
  disabled,
  onChange,
}: {
  type: AdminQuestionType
  counts: QuestionCounts
  disabled: boolean
  onChange: (type: AdminQuestionType, delta: 1 | -1) => void
}) {
  const label = TYPE_LABEL[type]
  const stepButton = `flex size-8 cursor-pointer items-center justify-center rounded-[8px] border border-border bg-surface text-body-sm font-bold text-ink transition-colors enabled:hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-40 ${focusRing}`
  return (
    <div
      role="group"
      aria-label={`${label} 문제 수`}
      className="flex items-center gap-2.5 rounded-sm border border-border bg-surface-muted py-1.5 pr-1.5 pl-3"
    >
      <span className="text-meta font-medium text-ink">{label}</span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onChange(type, -1)}
          disabled={disabled || !canChangeCount(counts, type, -1)}
          aria-label={`${label} 하나 줄이기`}
          className={stepButton}
        >
          <span aria-hidden>−</span>
        </button>
        <output
          aria-live="polite"
          aria-label={`${label} ${counts[type]}개`}
          className="w-4 text-center text-body-sm font-bold text-ink tabular-nums"
        >
          {counts[type]}
        </output>
        <button
          type="button"
          onClick={() => onChange(type, 1)}
          disabled={disabled || !canChangeCount(counts, type, 1)}
          aria-label={`${label} 하나 늘리기`}
          className={stepButton}
        >
          <span aria-hidden>+</span>
        </button>
      </div>
    </div>
  )
}

function BatchNotices({ batch }: { batch: BatchSummary }) {
  const rejected = batch.rejections.length
  const lines = summarizeRejections(batch.rejections)
  return (
    <div role="status" className="flex flex-col gap-2">
      {rejected > 0 ? (
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-sm border border-danger-soft bg-danger-subtle px-3.5 py-2.5 text-caption">
          <Icon name="warning" size={16} className="text-danger-strong" />
          <span className="font-bold text-danger-strong">
            자동 검증에서 {rejected}문제가 제외됐어요
          </span>
          <span className="text-danger-strong">{lines.join(', ')}</span>
        </p>
      ) : null}
      {batch.added === 0 ? (
        <p className="rounded-sm bg-surface-muted px-3.5 py-2.5 text-caption font-medium text-ink">
          새로 추가된 후보가 없어요. 문제 수나 주제를 바꿔 다시 만들어 보세요.
        </p>
      ) : (
        <p className="sr-only">새 후보 {batch.added}개를 추가했어요.</p>
      )}
      {batch.duplicates > 0 ? (
        <p className="rounded-sm bg-surface-muted px-3.5 py-2.5 text-caption text-ink-muted">
          이미 있는 후보와 같은 문제 {batch.duplicates}개는 빼고 보여 줘요.
        </p>
      ) : null}
      {batch.incomplete > 0 ? (
        <p className="rounded-sm bg-surface-muted px-3.5 py-2.5 text-caption text-ink-muted">
          내용이 빠진 후보 {batch.incomplete}개는 빼고 보여 줘요.
        </p>
      ) : null}
    </div>
  )
}

/** A-03 위쪽: 레슨 주제와 제목, 추천 주제, 유형별 문제 수, 후보 만들기. */
export function LessonSetupPanel(props: LessonSetupPanelProps) {
  const {
    sectionId,
    disasterGroup,
    topic,
    topicError,
    topicRef,
    onTopicChange,
    onPickTopic,
    title,
    titleError,
    titleRef,
    onTitleChange,
    counts,
    onCountChange,
    generating,
    hasCandidates,
    onGenerate,
    generateError,
    lastBatch,
  } = props
  const total = totalCount(counts)

  return (
    <section
      aria-label="레슨 설정과 후보 만들기"
      className={`${panel} flex flex-col gap-4.5 px-6 py-5.5`}
    >
      <div className="grid grid-cols-1 gap-5 md:grid-cols-[minmax(0,612fr)_minmax(0,500fr)]">
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="lesson-topic"
            className="text-meta font-bold text-ink"
          >
            레슨 주제
          </label>
          <input
            ref={topicRef}
            id="lesson-topic"
            type="text"
            value={topic}
            onChange={(event) => onTopicChange(event.target.value)}
            disabled={generating}
            aria-invalid={topicError ? true : undefined}
            aria-describedby={
              topicError ? 'lesson-topic-error' : 'lesson-topic-hint'
            }
            placeholder="예: 지진 - 엘리베이터에 있을 경우"
            className={`${field.base} h-11 disabled:opacity-60 ${topicError ? field.invalid : field.ok}`}
          />
          {topicError ? (
            <p
              id="lesson-topic-error"
              className="text-caption font-medium text-danger-strong"
            >
              {topicError}
            </p>
          ) : (
            <p id="lesson-topic-hint" className="text-caption text-ink-muted">
              행동요령 근거 검색에 쓰여요 (최대 {LIMITS.topic}자,{' '}
              <span className="tabular-nums">{charCount(topic.trim())}자</span>)
            </p>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="lesson-title"
            className="text-meta font-bold text-ink"
          >
            레슨 제목
          </label>
          <input
            ref={titleRef}
            id="lesson-title"
            type="text"
            value={title}
            onChange={(event) => onTitleChange(event.target.value)}
            aria-invalid={titleError ? true : undefined}
            aria-describedby={
              titleError ? 'lesson-title-error' : 'lesson-title-hint'
            }
            placeholder="예: 엘리베이터에 있을 때"
            className={`${field.base} h-11 ${titleError ? field.invalid : field.ok}`}
          />
          {titleError ? (
            <p
              id="lesson-title-error"
              className="text-caption font-medium text-danger-strong"
            >
              {titleError}
            </p>
          ) : (
            <p id="lesson-title-hint" className="text-caption text-ink-muted">
              아이 학습 경로에 그대로 보여요 (중간점과 줄표 제외)
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <h2 className="text-caption font-bold text-ink">추천 주제</h2>
        <TopicSuggestions
          sectionId={sectionId}
          disasterGroup={disasterGroup}
          topic={topic}
          disabled={generating}
          onPick={onPickTopic}
        />
      </div>

      <hr className="border-surface-sunken" />

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          {QUESTION_TYPES.map((type) => (
            <Stepper
              key={type}
              type={type}
              counts={counts}
              disabled={generating}
              onChange={onCountChange}
            />
          ))}
          <p className="text-caption font-medium text-ink-muted tabular-nums">
            합계 {total}문제 ({MIN_TOTAL}~{MAX_TOTAL}개, 유형마다 {MAX_PER_TYPE}
            개까지)
          </p>
        </div>
        <button
          type="button"
          onClick={onGenerate}
          disabled={generating}
          className={button.primary}
        >
          <Icon name="sparkle" size={16} />
          {generating
            ? '후보를 만드는 중...'
            : hasCandidates
              ? 'AI 후보 더 만들기'
              : 'AI 문제 후보 만들기'}
        </button>
      </div>

      {generateError ? (
        <p
          role="alert"
          className="flex items-center gap-2 rounded-sm border border-danger-soft bg-danger-subtle px-3.5 py-2.5 text-meta font-medium text-danger-strong"
        >
          <Icon name="warning" size={16} />
          {generateError}
        </p>
      ) : null}

      {lastBatch && !generating ? <BatchNotices batch={lastBatch} /> : null}
    </section>
  )
}
