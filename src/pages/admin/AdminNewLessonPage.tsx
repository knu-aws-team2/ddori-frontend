import { useEffect, useReducer, useRef, useState } from 'react'
import { Link, useBlocker, useNavigate, useParams } from 'react-router'
import type { AdminQuestionType } from '@/entities/admin/api'
import {
  useAdminSections,
  useCreateLesson,
  useGenerateCandidates,
} from '@/features/admin-training/api'
import {
  acceptedCandidates,
  initialReviewState,
  LESSON_QUESTION_COUNT,
  type QuestionCounts,
  readSaveRejections,
  reviewReducer,
  titleFromTopic,
  toLessonRequest,
  validateTitle,
  validateTopic,
} from '@/features/admin-training/review'
import { savedLessonState } from '@/features/admin-training/saved-lesson'
import { sectionIconTone } from '@/features/admin-training/section-tone'
import { getSectionMeta } from '@/features/training/section-meta'
import { getAccessToken } from '@/shared/api/access-token'
import { ErrorCode, isApiError } from '@/shared/api/api-error'
import { paths } from '@/shared/lib/paths'
import { Icon } from '@/shared/ui/Icon'
import { AcceptedPanel } from '@/pages/admin/new-lesson/AcceptedPanel'
import { AdminDialog } from '@/pages/admin/new-lesson/AdminDialog'
import { CandidateCard } from '@/pages/admin/new-lesson/CandidateCard'
import { LessonSetupPanel } from '@/pages/admin/new-lesson/LessonSetupPanel'
import { PreviewDialog } from '@/pages/admin/new-lesson/PreviewDialog'
import { button, focusRing, panel } from '@/pages/admin/new-lesson/styles'

const DEFAULT_COUNTS: QuestionCounts = {
  OX: 2,
  MULTIPLE_CHOICE: 2,
  ORDERING: 1,
}

function parseSectionId(raw: string | undefined): number | null {
  if (!raw || !/^\d+$/u.test(raw)) return null
  const id = Number(raw)
  return Number.isSafeInteger(id) && id > 0 ? id : null
}

function isAbort(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError'
}

function generateErrorMessage(error: unknown): string {
  if (!isApiError(error))
    return '문제를 만들지 못했어요. 잠시 후 다시 시도해 주세요.'
  if (error.kind === 'network')
    return '인터넷 연결을 확인하고 다시 시도해 주세요.'
  switch (error.code) {
    case ErrorCode.GROUNDING_NOT_FOUND:
      return '이 주제로 찾은 행동요령 근거가 없어요. 추천 주제를 고르거나 주제를 바꿔 보세요.'
    case ErrorCode.QUESTION_GENERATION_UNAVAILABLE:
      return '지금은 문제 생성을 쓸 수 없어요. 서버의 AI 설정을 확인해 주세요.'
    case ErrorCode.INVALID_INPUT:
      return '주제나 문제 수가 올바르지 않아요. 주제는 200자까지, 문제는 모두 합쳐 1~6개예요.'
    default:
      return '문제를 만들지 못했어요. 잠시 후 다시 시도해 주세요.'
  }
}

function BackLink() {
  return (
    <Link
      to={paths.adminHome}
      className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-sm border border-border bg-surface px-3.5 text-meta font-medium text-ink transition-colors hover:bg-surface-muted ${focusRing}`}
    >
      <Icon name="back" size={16} />
      목록으로
    </Link>
  )
}

/** 후보를 만드는 15~20초 동안 보여 준다. 지난 시간을 세고, 그만둘 수 있다. */
function GeneratingCard({ onCancel }: { onCancel: () => void }) {
  const [seconds, setSeconds] = useState(0)
  useEffect(() => {
    const timer = window.setInterval(() => setSeconds((s) => s + 1), 1000)
    return () => window.clearInterval(timer)
  }, [])

  return (
    <div
      role="status"
      className={`${panel} flex flex-col gap-4 overflow-hidden px-5.5 py-5`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex size-9 items-center justify-center rounded-full bg-info-soft text-info">
            <Icon
              name="sparkle"
              size={18}
              className="motion-safe:animate-spin motion-safe:[animation-duration:2.4s]"
            />
          </span>
          <div>
            <p className="text-body-sm font-bold text-ink">
              행동요령 원문을 찾아 문제를 만들고 있어요
            </p>
            <p className="text-caption text-ink-muted tabular-nums">
              보통 15초에서 20초쯤 걸려요. {seconds}초 지났어요.
            </p>
          </div>
        </div>
        <button type="button" onClick={onCancel} className={button.outline}>
          그만 만들기
        </button>
      </div>
      <div aria-hidden className="flex flex-col gap-2.5">
        {[0, 1].map((i) => (
          <div
            key={i}
            className="flex animate-pulse flex-col gap-2.5 rounded-sm bg-surface-muted p-4"
          >
            <div className="h-4 w-3/5 rounded bg-surface-sunken" />
            <div className="h-8 w-full rounded bg-surface-sunken" />
            <div className="h-3 w-2/5 rounded bg-surface-sunken" />
          </div>
        ))}
      </div>
    </div>
  )
}

function SectionMissing() {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <BackLink />
      </div>
      <section className={`${panel} px-8 py-14 text-center`}>
        <h1 className="text-section font-bold text-ink">
          이 섹션을 찾을 수 없어요
        </h1>
        <p className="mt-2 text-body-sm text-ink-muted">
          목록에서 레슨을 넣을 섹션을 다시 골라 주세요.
        </p>
      </section>
    </div>
  )
}

/** A-03 레슨 만들기와 문제 검수(/admin/sections/:sectionId/new-lesson). */
export function AdminNewLessonPage() {
  const { sectionId: rawSectionId } = useParams()
  const sectionId = parseSectionId(rawSectionId)
  if (sectionId === null) return <SectionMissing />
  // 섹션이 바뀌면 검수 상태를 처음부터 시작한다.
  return <NewLessonWorkspace key={sectionId} sectionId={sectionId} />
}

function NewLessonWorkspace({ sectionId }: { sectionId: number }) {
  const navigate = useNavigate()
  const sections = useAdminSections()
  const section = sections.data?.find((s) => s.id === sectionId)

  const [topic, setTopic] = useState('')
  const [title, setTitle] = useState('')
  // 추천 주제를 고를 때 자동으로 채운 제목. 관리자가 직접 고친 제목은 덮어쓰지 않는다.
  const autoTitle = useRef('')
  const [topicError, setTopicError] = useState<string | null>(null)
  const [titleError, setTitleError] = useState<string | null>(null)
  const topicRef = useRef<HTMLInputElement>(null)
  const titleRef = useRef<HTMLInputElement>(null)
  const [counts, setCounts] = useState<QuestionCounts>(DEFAULT_COUNTS)

  const [review, dispatch] = useReducer(reviewReducer, initialReviewState)
  const [editing, setEditing] = useState<ReadonlySet<number>>(new Set())
  const [previewKey, setPreviewKey] = useState<number | null>(null)

  const generate = useGenerateCandidates()
  const generation = useRef<AbortController | null>(null)
  const [generateError, setGenerateError] = useState<string | null>(null)

  const save = useCreateLesson()
  const [saveError, setSaveError] = useState<string | null>(null)
  const leaving = useRef(false)

  // 화면을 떠나면 진행 중인 후보 만들기를 끊는다.
  useEffect(() => () => generation.current?.abort(), [])

  const accepted = acceptedCandidates(review)
  const slotOf = (key: number) => {
    const index = review.accepted.indexOf(key)
    return index < 0 ? null : index + 1
  }
  const slotsFull = review.accepted.length >= LESSON_QUESTION_COUNT

  // ── 화면 떠나기 막기: 만든 후보는 저장하지 않으면 사라진다 ──
  const dirty = review.candidates.length > 0 || generate.isPending
  const dirtyRef = useRef(dirty)
  useEffect(() => {
    dirtyRef.current = dirty
  }, [dirty])

  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirtyRef.current &&
      !leaving.current &&
      // 로그아웃이나 토큰 만료로 로그인 화면에 가는 것은 막지 않는다.
      getAccessToken() !== null &&
      currentLocation.pathname !== nextLocation.pathname,
  )

  useEffect(() => {
    if (!dirty) return
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault()
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [dirty])

  // ── 주제와 제목 ──
  function changeTopic(value: string) {
    setTopic(value)
    if (topicError) setTopicError(validateTopic(value))
  }

  function pickTopic(value: string) {
    changeTopic(value)
    setTopicError(null)
    if (!title.trim() || title === autoTitle.current) {
      const next = titleFromTopic(value)
      autoTitle.current = next
      setTitle(next)
      setTitleError(null)
    }
  }

  function changeTitle(value: string) {
    setTitle(value)
    if (titleError) setTitleError(validateTitle(value))
  }

  function changeCount(type: AdminQuestionType, delta: 1 | -1) {
    setCounts((prev) => ({ ...prev, [type]: prev[type] + delta }))
  }

  // ── 후보 만들기 ──
  async function handleGenerate() {
    if (generation.current) return
    const problem = validateTopic(topic)
    if (problem) {
      setTopicError(problem)
      topicRef.current?.focus()
      return
    }
    setTopicError(null)
    setGenerateError(null)
    const controller = new AbortController()
    generation.current = controller
    try {
      const response = await generate.mutateAsync({
        body: {
          topic: topic.trim(),
          oxCount: counts.OX,
          multipleChoiceCount: counts.MULTIPLE_CHOICE,
          orderingCount: counts.ORDERING,
        },
        signal: controller.signal,
      })
      if (controller.signal.aborted) return
      dispatch({ type: 'add', response })
    } catch (error) {
      if (controller.signal.aborted || isAbort(error)) return
      if (
        isApiError(error) &&
        error.code === ErrorCode.INVALID_INPUT &&
        error.fieldErrors.topic
      ) {
        setTopicError(error.fieldErrors.topic)
        return
      }
      setGenerateError(generateErrorMessage(error))
    } finally {
      // 그만둔 뒤 새로 시작한 요청이 있으면 그 상태는 건드리지 않는다.
      if (generation.current === controller) {
        generation.current = null
        generate.reset()
      }
    }
  }

  function cancelGenerate() {
    generation.current?.abort()
    generation.current = null
    generate.reset()
  }

  // ── 검수 ──
  function startEdit(key: number) {
    setEditing((prev) => new Set(prev).add(key))
  }

  function stopEdit(key: number) {
    setEditing((prev) => {
      const next = new Set(prev)
      next.delete(key)
      return next
    })
  }

  function accept(key: number) {
    dispatch({ type: 'accept', key })
    setSaveError(null)
  }

  function unaccept(key: number) {
    dispatch({ type: 'unaccept', key })
    setSaveError(null)
  }

  function discard(key: number) {
    dispatch({ type: 'discard', key })
    stopEdit(key)
    setSaveError(null)
  }

  function showCandidate(key: number) {
    document
      .getElementById(`candidate-${key}-question`)
      ?.closest('article')
      ?.scrollIntoView?.({ behavior: 'smooth', block: 'center' })
  }

  // ── 저장 ──
  async function handleSave() {
    if (save.isPending) return
    const topicProblem = validateTopic(topic)
    const titleProblem = validateTitle(title)
    setTopicError(topicProblem)
    setTitleError(titleProblem)
    if (topicProblem || titleProblem) {
      ;(topicProblem ? topicRef : titleRef).current?.focus()
      return
    }
    if (accepted.length !== LESSON_QUESTION_COUNT) return
    if (accepted.some((c) => editing.has(c.key))) {
      setSaveError(
        '고치는 중인 문제가 있어요. 고친 내용을 적용하거나 취소한 뒤 저장해 주세요.',
      )
      return
    }
    setSaveError(null)
    try {
      const lesson = await save.mutateAsync(
        toLessonRequest(sectionId, title, topic, accepted),
      )
      leaving.current = true
      void navigate(paths.adminHome, {
        state: savedLessonState({
          sectionTitle: section?.title ?? '',
          title: lesson.title ?? title.trim(),
          step: lesson.step ?? null,
        }),
      })
    } catch (error) {
      if (isApiError(error) && error.code === ErrorCode.INVALID_QUESTION) {
        const rejections = readSaveRejections(error)
        dispatch({ type: 'saveRejected', rejections })
        setSaveError(
          rejections.length > 0
            ? `서버 검증을 통과하지 못한 문제가 ${rejections.length}개 있어요. 표시한 문제를 고치거나 빼고 다시 저장해 주세요.`
            : '서버 검증을 통과하지 못한 문제가 있어요. 문제를 확인하고 다시 저장해 주세요.',
        )
        return
      }
      if (isApiError(error) && error.code === ErrorCode.INVALID_INPUT) {
        const fields = error.fieldErrors
        if (fields.topic) setTopicError(fields.topic)
        if (fields.title) setTitleError(fields.title)
        if (fields.topic) topicRef.current?.focus()
        else if (fields.title) titleRef.current?.focus()
        setSaveError(
          fields.topic || fields.title
            ? '레슨 주제나 제목을 확인해 주세요.'
            : '입력값이 올바르지 않아요. 문제 4개와 제목, 주제를 확인해 주세요.',
        )
        return
      }
      if (isApiError(error) && error.code === ErrorCode.SECTION_NOT_FOUND) {
        setSaveError('섹션을 찾을 수 없어요. 목록에서 섹션을 다시 골라 주세요.')
        return
      }
      setSaveError(
        isApiError(error) && error.kind === 'network'
          ? '인터넷 연결을 확인하고 다시 저장해 주세요. 검수한 내용은 그대로 있어요.'
          : '레슨을 저장하지 못했어요. 잠시 후 다시 저장해 주세요.',
      )
    }
  }

  // 섹션 목록을 받았는데 이 섹션이 없으면 만들 곳이 없다.
  if (sections.data && !section) return <SectionMissing />

  const meta = section
    ? getSectionMeta(section.code ?? '', section.title ?? '')
    : null
  const nextStep = section
    ? Math.max(0, ...(section.lessons ?? []).map((l) => l.step ?? 0)) + 1
    : null
  const generating = generate.isPending
  const previewCandidate =
    previewKey === null
      ? undefined
      : review.candidates.find((c) => c.key === previewKey)

  return (
    <div className="flex flex-col gap-5.5">
      <div className="flex flex-wrap items-center gap-3.5">
        <BackLink />
        <div className="flex min-w-0 flex-wrap items-center gap-2.5">
          {meta ? (
            <span
              aria-hidden
              className={`flex size-9 shrink-0 items-center justify-center rounded-sm ${sectionIconTone(section?.code)}`}
            >
              <Icon name={meta.icon} size={20} />
            </span>
          ) : null}
          <h1
            aria-label={
              section?.title ? `레슨 만들기: ${section.title}` : undefined
            }
            className="text-[22px] font-bold tracking-tight text-ink"
          >
            {section?.title ?? '레슨 만들기'}
          </h1>
          {nextStep !== null ? (
            <span className="rounded-full bg-primary-soft px-2.5 py-1 text-caption font-bold text-ink tabular-nums">
              {nextStep}단계로 추가돼요
            </span>
          ) : sections.isError ? (
            <button
              type="button"
              onClick={() => void sections.refetch()}
              className={`cursor-pointer rounded-sm text-caption font-bold text-ink-muted underline underline-offset-2 ${focusRing}`}
            >
              섹션 정보를 불러오지 못했어요. 다시 불러오기
            </button>
          ) : (
            <span className="h-6 w-28 animate-pulse rounded-full bg-surface-sunken" />
          )}
        </div>
      </div>

      <fieldset
        disabled={save.isPending}
        className="contents"
        aria-label="레슨 설정과 검수"
      >
        <LessonSetupPanel
          sectionId={sectionId}
          disasterGroup={section?.disasterGroup ?? null}
          topic={topic}
          topicError={topicError}
          topicRef={topicRef}
          onTopicChange={changeTopic}
          onPickTopic={pickTopic}
          title={title}
          titleError={titleError}
          titleRef={titleRef}
          onTitleChange={changeTitle}
          counts={counts}
          onCountChange={changeCount}
          generating={generating}
          hasCandidates={review.candidates.length > 0}
          onGenerate={() => void handleGenerate()}
          generateError={generateError}
          lastBatch={review.lastBatch}
        />

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_396px]">
          <section
            aria-labelledby="candidates-heading"
            className="flex min-w-0 flex-col gap-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2
                id="candidates-heading"
                className="text-title-sm font-bold text-ink tabular-nums"
              >
                생성된 문제 후보 {review.candidates.length}개
              </h2>
              {review.lastDiscarded ? (
                <p
                  role="status"
                  className="flex items-center gap-2 text-meta text-ink-muted"
                >
                  후보를 버렸어요.
                  <button
                    type="button"
                    onClick={() => dispatch({ type: 'undoDiscard' })}
                    className={`min-h-8 cursor-pointer rounded-sm px-1 font-bold text-ink underline underline-offset-2 ${focusRing}`}
                  >
                    되돌리기
                  </button>
                </p>
              ) : null}
            </div>

            {generating ? <GeneratingCard onCancel={cancelGenerate} /> : null}

            {review.candidates.length === 0 && !generating ? (
              <div
                className={`${panel} flex flex-col items-center px-6 py-14 text-center`}
              >
                <span className="flex size-11 items-center justify-center rounded-full bg-surface-sunken text-ink-muted">
                  <Icon name="sparkle" size={20} />
                </span>
                <p className="mt-3 text-body-sm font-bold text-ink">
                  아직 만든 후보가 없어요
                </p>
                <p className="mt-1 text-meta text-ink-muted">
                  주제와 문제 수를 정하고 AI 문제 후보 만들기를 눌러 주세요.
                  후보는 저장되지 않고, 수락한 4문제만 레슨으로 저장돼요.
                </p>
              </div>
            ) : null}

            {review.candidates.map((candidate) => (
              <CandidateCard
                key={candidate.key}
                candidate={candidate}
                slot={slotOf(candidate.key)}
                slotsFull={slotsFull}
                editing={editing.has(candidate.key)}
                otherQuestions={review.candidates
                  .filter((c) => c.key !== candidate.key)
                  .map((c) => c.draft.question)}
                onAccept={() => accept(candidate.key)}
                onUnaccept={() => unaccept(candidate.key)}
                onDiscard={() => discard(candidate.key)}
                onEdit={() => startEdit(candidate.key)}
                onCancelEdit={() => stopEdit(candidate.key)}
                onSaveEdit={(draft) => {
                  dispatch({ type: 'update', key: candidate.key, draft })
                  stopEdit(candidate.key)
                  setSaveError(null)
                }}
                onPreview={() => setPreviewKey(candidate.key)}
              />
            ))}
          </section>

          <AcceptedPanel
            accepted={accepted}
            saving={save.isPending}
            saveError={saveError}
            onRemove={unaccept}
            onShow={showCandidate}
            onSave={() => void handleSave()}
          />
        </div>
      </fieldset>

      {previewCandidate ? (
        <PreviewDialog
          candidate={previewCandidate}
          slot={slotOf(previewCandidate.key)}
          acceptedCount={review.accepted.length}
          onAccept={() => accept(previewCandidate.key)}
          onUnaccept={() => unaccept(previewCandidate.key)}
          onEdit={() => {
            setPreviewKey(null)
            startEdit(previewCandidate.key)
          }}
          onClose={() => setPreviewKey(null)}
        />
      ) : null}

      {blocker.state === 'blocked' ? (
        <AdminDialog
          labelledBy="leave-title"
          onClose={() => blocker.reset()}
          className="max-w-110"
        >
          <div className="flex flex-col gap-2 px-6 pt-6 pb-5">
            <h2 id="leave-title" className="text-title-sm font-bold text-ink">
              검수 중인 후보가 사라져요
            </h2>
            <p className="text-body-sm leading-relaxed text-ink-muted">
              후보는 저장되지 않아요. 이 화면을 나가면 만든 후보와 수락한 문제가
              모두 사라져요.
            </p>
          </div>
          <div className="flex justify-end gap-2 border-t border-border px-6 py-4">
            <button
              type="button"
              onClick={() => blocker.reset()}
              className={`${button.outline} h-11`}
            >
              계속 검수하기
            </button>
            <button
              type="button"
              onClick={() => {
                generation.current?.abort()
                blocker.proceed()
              }}
              className={`${button.danger} h-11 font-bold`}
            >
              나가기
            </button>
          </div>
        </AdminDialog>
      ) : null}
    </div>
  )
}
