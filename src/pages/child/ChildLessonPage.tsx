import { useEffect, useReducer, useRef, useState, type ReactNode } from 'react'
import { Link, Navigate, useParams } from 'react-router'
import type { LessonDetail } from '@/entities/training/api'
import {
  useCompleteLesson,
  useLesson,
  useTrainingSections,
} from '@/features/training/api'
import {
  currentQuestion,
  isCorrect,
  isFinished,
  isRetry,
  sessionReducer,
  startSession,
} from '@/features/training/lesson-session'
import { AnswerFeedback } from '@/features/training/ui/AnswerFeedback'
import {
  LessonResult,
  LessonResultPending,
} from '@/features/training/ui/LessonResult'
import { LessonIntro } from '@/features/training/ui/LessonIntro'
import { LessonTag } from '@/features/training/ui/LessonTag'
import { LockChecking } from '@/features/training/ui/LockChecking'
import { QuestionCard } from '@/features/training/ui/QuestionCard'
import { useLearningLock } from '@/features/training/use-learning-lock'
import { paths } from '@/shared/lib/paths'
import { isApiError } from '@/shared/api/api-error'
import totoCheer from '@/shared/assets/characters/toto-cheer.png'
import { Button } from '@/shared/ui/Button'
import { Icon } from '@/shared/ui/Icon'

function TopBar({
  backTo,
  done,
  total,
}: {
  backTo: string
  done: number
  total: number
}) {
  const percent = total === 0 ? 0 : Math.round((done / total) * 100)
  return (
    <div className="flex h-20 items-center gap-3">
      <Link
        to={backTo}
        aria-label="그만하고 레슨 목록으로 돌아가기"
        className="flex size-11 shrink-0 items-center justify-center rounded-full bg-surface-sunken text-ink-muted transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink active:translate-y-px"
      >
        <Icon name="close" size={22} />
      </Link>
      <div
        role="progressbar"
        aria-label="맞힌 문제"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
        aria-valuetext={`${total}문제 중 ${done}문제 맞혔어요`}
        className="h-4 flex-1 overflow-hidden rounded-full bg-surface-sunken"
      >
        <div
          className="h-full rounded-full bg-primary transition-[width] duration-500 ease-out"
          style={{ width: `${percent}%` }}
        />
      </div>
      <p className="w-10 text-right font-display text-card-title text-ink-muted">
        {done}/{total}
      </p>
    </div>
  )
}

// lessonId 는 주소의 레슨 번호다. 응답의 lesson.id 는 명세 타입상 비어 있을 수 있어서 완료 요청에 쓰지 않는다.
function LessonPlay({
  lessonId,
  lesson,
}: {
  lessonId: number
  lesson: LessonDetail
}) {
  const [session, dispatch] = useReducer(
    sessionReducer,
    lesson.questions ?? [],
    startSession,
  )
  const complete = useCompleteLesson(lessonId)
  const sent = useRef(false)
  const backTo = lesson.sectionCode
    ? `/child/learn/sections/${lesson.sectionCode}`
    : '/child/learn'
  const finished = isFinished(session)
  const title = lesson.title ?? ''
  const step = lesson.step ?? 1
  const sectionCode = lesson.sectionCode ?? ''
  // 재난 이름은 레슨 응답에 없어서 섹션 목록에서 찾는다. 학습 탭에서 왔으면 이미 받아 둔 목록이다.
  const { data: sections } = useTrainingSections()
  const group =
    sections?.find((s) => s.code === sectionCode)?.disasterGroup ?? undefined
  // 아직 끝내지 않은 레슨에 들어올 때만 인트로를 띄운다(#153). 다시 하는 레슨은 바로 문제로 간다.
  // show: 인트로만 보인다 → leaving: 인트로가 걷히며 문제가 들어온다 → gone
  const [intro, setIntro] = useState<'show' | 'leaving' | 'gone'>(() =>
    lesson.status === 'AVAILABLE' &&
    !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      ? 'show'
      : 'gone',
  )
  const tagTitleRef = useRef<HTMLSpanElement>(null)

  // 처음 맞힌 순간 응원하는 또또 그림을 그때 불러오면 잠깐 비어 보인다. 문제를 푸는 동안 미리 받아 둔다.
  useEffect(() => {
    new Image().src = totoCheer
  }, [])

  useEffect(() => {
    if (finished && !sent.current) {
      sent.current = true
      complete.mutate(session.firstWrongIds)
    }
  }, [finished, complete, session.firstWrongIds])

  if (finished) {
    if (complete.data) {
      return (
        <LessonResult
          lessonId={lessonId}
          title={title}
          result={complete.data}
          wrongCount={session.firstWrongIds.length}
          backTo={backTo}
        />
      )
    }
    return (
      <LessonResultPending
        failed={complete.isError}
        onRetry={() => complete.mutate(session.firstWrongIds)}
      />
    )
  }

  const question = currentQuestion(session)!
  const answered = session.picked !== null
  const correct = answered && isCorrect(question, session.picked!)

  return (
    <>
      <div inert={intro !== 'gone'}>
        <TopBar
          backTo={backTo}
          done={session.correctIds.length}
          total={session.total}
        />
        <LessonTag
          sectionCode={sectionCode}
          group={group}
          step={step}
          title={title}
          titleRef={tagTitleRef}
          hideTitle={intro !== 'gone'}
          playIcon={intro !== 'show'}
        />
        {/* 인트로가 걷히기 시작할 때 문제를 그려서, 문제가 옆에서 들어오는 움직임이 그때 보이게 한다 */}
        {intro === 'show' ? null : (
          // 같은 문제를 다시 풀 때도 보기 상태가 비워지게 index를 key에 넣는다
          <div className={`pt-4 ${answered ? 'pb-72' : 'pb-10'}`}>
            <QuestionCard
              key={`${question.id}-${session.index}`}
              question={question}
              picked={session.picked}
              retry={isRetry(session)}
              onAnswer={(picked) => dispatch({ type: 'answer', picked })}
            />
          </div>
        )}
        {answered ? (
          <AnswerFeedback
            key={session.index}
            correct={correct}
            explanation={question.explanation ?? ''}
            willRetry={!correct}
            onNext={() => dispatch({ type: 'next' })}
          />
        ) : null}
      </div>
      {intro === 'gone' ? null : (
        <LessonIntro
          sectionCode={sectionCode}
          group={group}
          step={step}
          title={title}
          targetRef={tagTitleRef}
          onLeave={() => setIntro('leaving')}
          onDone={() => setIntro('gone')}
        />
      )}
    </>
  )
}

function Message({
  title,
  body,
  action,
}: {
  title: string
  body: string
  action?: ReactNode
}) {
  return (
    <section className="flex flex-col items-center pt-24 text-center">
      <p className="font-display text-hero text-ink">{title}</p>
      <p className="mt-2 text-body text-ink-muted">{body}</p>
      <div className="mt-6 flex w-full flex-col gap-3">
        {action}
        <Link
          to="/child/learn"
          className="flex h-16 w-full items-center justify-center rounded-lg bg-surface font-display text-button text-ink shadow-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        >
          학습으로 돌아가기
        </Link>
      </div>
    </section>
  )
}

function LessonContent({ id }: { id: number }) {
  const { data, isPending, isError, isPaused, error, refetch } = useLesson(id)

  if (isPending && isPaused) {
    return (
      <Message
        title="인터넷이 끊겼어요"
        body="인터넷을 확인하고 다시 눌러 주세요."
        action={<Button onClick={() => void refetch()}>다시 열기</Button>}
      />
    )
  }

  if (isPending) {
    return (
      <p className="pt-24 text-center font-display text-section text-ink-muted">
        문제를 가져오고 있어요
      </p>
    )
  }

  if (isError) {
    const offline = isApiError(error) && error.kind === 'network'
    return (
      <Message
        title={offline ? '인터넷이 끊겼어요' : '문제를 열지 못했어요'}
        body={
          offline
            ? '인터넷을 확인하고 다시 눌러 주세요.'
            : '아직 잠긴 레슨이거나 인터넷이 끊겼어요.'
        }
        action={<Button onClick={() => void refetch()}>다시 열기</Button>}
      />
    )
  }

  if ((data.questions ?? []).length === 0) {
    return (
      <Message title="아직 문제가 없어요" body="이 레슨 문제는 곧 생겨요." />
    )
  }

  return <LessonPlay key={id} lessonId={id} lesson={data} />
}

/** 레슨 풀이(/child/learn/lessons/:lessonId). 탭바 없이 문제에만 집중한다. */
export function ChildLessonPage() {
  const { lessonId } = useParams()
  const lock = useLearningLock()

  return (
    <main className="min-h-dvh pt-2 pb-4">
      {lock === 'loading' ? (
        <div className="pt-4">
          <LockChecking />
        </div>
      ) : lock === 'locked' ? (
        <Navigate to={paths.childHome} replace />
      ) : (
        <LessonContent id={Number(lessonId)} />
      )}
    </main>
  )
}
