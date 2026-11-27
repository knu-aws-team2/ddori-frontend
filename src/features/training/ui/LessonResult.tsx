import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { badgeImageByCode } from '@/entities/badge/images'
import type { LessonCompletion } from '@/entities/training/api'
import type { StampState } from '@/features/training/stamp-state'
import { BadgeCelebration } from '@/features/training/ui/BadgeCelebration'
import totoCheer from '@/shared/assets/characters/toto-cheer.png'
import { canAnimate } from '@/shared/lib/motion'
import { useCountUp } from '@/shared/lib/use-count-up'
import { Button } from '@/shared/ui/Button'
import { Icon } from '@/shared/ui/Icon'

type LessonResultProps = {
  /** 주소의 레슨 번호. 레슨 목록에서 방금 찍힌 도장을 찾을 때 쓴다 */
  lessonId: number
  title: string
  result: LessonCompletion
  /** 처음에 틀린 문제 수 */
  wrongCount: number
  backTo: string
}

const linkButton = [
  'flex h-16 w-full items-center justify-center rounded-lg font-display text-button shadow-raised',
  'transition-transform active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink',
].join(' ')

/**
 * 결과는 한 번에 뜨지 않고 박자를 나눠 나온다(ms). 하나가 나오고 잠깐 쉰 뒤 다음이 나온다.
 * 1) 히어로(또또, 제목, 만점) → 2) 포인트 카드 → 숫자가 올라가고 앉는다 → 3) 레벨 카드(레벨업이면 한 번 커진다)
 * → 4) 새 배지가 있으면 축하 창 → 5) 배지 카드와 버튼
 * 화면이나 건너뛰기 버튼을 누르면 바로 끝 상태로 건너뛴다. 레슨 이동 버튼은 연출이 끝난 뒤에 나온다.
 */
const at = {
  toto: 120,
  title: 400,
  subtitle: 520,
  perfect: 800,
  points: 1300,
  countUp: 1800,
  land: 2600,
  level: 2900,
  levelUp: 3400,
} as const
const COUNT_MS = at.land - at.countUp
/** styles.css 의 rise-in(450ms), level-in 의 두 번째 pop(360ms) 길이 */
const RISE_MS = 450
const LEVEL_POP_MS = 360
/** 레벨 카드가 다 앉은 뒤 배지 창이나 버튼이 나오기 전 쉬는 시간 */
const REST_MS = 600

type Phase = 'playing' | 'badge' | 'done'

const delay = (ms: number) => ({ animationDelay: `${ms}ms` })

/** 레슨을 다 맞힌 뒤 보이는 결과(TRAIN-03). 히어로 카드는 K-04 "괜찮아요 누른 뒤"를 따른다. */
export function LessonResult({
  lessonId,
  title,
  result,
  wrongCount,
  backTo,
}: LessonResultProps) {
  const badge = result.newBadge
  const badgeImage = badge?.code ? badgeImageByCode[badge.code] : undefined
  const perfect = wrongCount === 0
  const earned = result.pointsEarned ?? 0
  const afterPlay: Phase = badge ? 'badge' : 'done'
  // 레벨 카드가 다 나온 뒤(레벨업이면 한 번 커진 뒤) 잠깐 쉬고 다음으로 넘어간다.
  const playMs =
    (result.leveledUp ? at.levelUp + LEVEL_POP_MS : at.level + RISE_MS) +
    REST_MS

  // 움직임을 줄이는 설정이면 처음부터 끝 상태(배지가 있으면 축하 창)를 보여 준다.
  const [phase, setPhase] = useState<Phase>(() =>
    canAnimate() ? 'playing' : afterPlay,
  )
  const [skipped, setSkipped] = useState(false)
  const counted = useCountUp(earned, { delay: at.countUp, duration: COUNT_MS })
  const points = skipped ? earned : counted
  const skipButtonRef = useRef<HTMLButtonElement>(null)
  const actionsRef = useRef<HTMLDivElement>(null)
  const focusActions = useRef(false)

  useEffect(() => {
    if (phase !== 'playing') return
    const timer = setTimeout(() => {
      focusActions.current = document.activeElement === skipButtonRef.current
      setPhase(afterPlay)
    }, playMs)
    return () => clearTimeout(timer)
  }, [phase, afterPlay, playMs])

  // 건너뛰기 버튼이나 축하 창이 사라지면 첫 이동 링크로 포커스를 이어 준다.
  useEffect(() => {
    if (phase === 'done' && focusActions.current) {
      actionsRef.current?.querySelector('a')?.focus()
    }
  }, [phase])

  function skipAnimation() {
    focusActions.current = true
    setSkipped(true)
    setPhase(afterPlay)
  }

  /** 건너뛰면 애니메이션 클래스를 빼서 바로 끝 모습이 된다. */
  const play = (className: string) =>
    skipped ? '' : `${className} motion-reduce:animate-none`

  return (
    <section
      aria-labelledby="result-title"
      className="flex flex-col gap-4 pt-6"
      onClick={phase === 'playing' ? skipAnimation : undefined}
    >
      <div
        className={`flex flex-col items-center rounded-hero bg-success-status px-6 pt-6 pb-7 text-center ${play('animate-result-in')}`}
      >
        <span className="flex size-48 items-center justify-center rounded-full bg-primary">
          <img
            src={totoCheer}
            alt=""
            style={delay(at.toto)}
            className={`h-52 w-auto max-w-none object-contain ${play('animate-pop-in')}`}
          />
        </span>
        <h1
          id="result-title"
          style={delay(at.title)}
          className={`mt-3 font-display text-hero text-ink ${play('animate-rise-in')}`}
        >
          {result.alreadyCompleted ? '다시 풀기 끝!' : '레슨 완료!'}
        </h1>
        <p
          style={delay(at.subtitle)}
          className={`mt-1 text-body text-ink ${play('animate-rise-in')}`}
        >
          {title}
          {perfect ? ', 한 번에 다 맞혔어요' : ', 끝까지 해냈어요'}
        </p>
        {perfect ? (
          <p
            aria-hidden
            style={delay(at.perfect)}
            className={`mt-3 inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-1.5 font-display text-card-title text-ink shadow-raised ${play('animate-pop-in')}`}
          >
            <Icon name="sparkle" size={18} />
            만점!
          </p>
        ) : null}
      </div>

      <dl className="grid grid-cols-2 gap-3">
        <div
          style={delay(at.points)}
          className={`rounded-card bg-accent-soft px-4 py-3.5 ${play('animate-rise-in')}`}
        >
          <dt className="text-meta text-ink-muted">받은 포인트</dt>
          <dd
            style={earned > 0 ? delay(at.land) : undefined}
            className={`origin-left font-display text-hero text-ink tabular-nums ${
              earned > 0 ? play('animate-land') : ''
            }`}
          >
            +{points}P
          </dd>
        </div>
        <div
          style={
            result.leveledUp
              ? { animationDelay: `${at.level}ms, ${at.levelUp}ms` }
              : delay(at.level)
          }
          className={`rounded-card bg-info-soft px-4 py-3.5 ${
            result.leveledUp
              ? `ring-2 ring-info ring-inset ${play('animate-level-in')}`
              : play('animate-rise-in')
          }`}
        >
          <dt
            className={
              result.leveledUp
                ? 'font-display text-card-title text-info'
                : 'text-meta text-ink-muted'
            }
          >
            {result.leveledUp ? '레벨이 올랐어요!' : '내 레벨'}
          </dt>
          <dd className="font-display text-title-sm leading-normal text-info">
            LV.{result.level} {result.levelTitle}
          </dd>
          <dd className="text-meta text-ink-muted">
            모은 포인트 {result.totalPoints}P
          </dd>
        </div>
      </dl>

      {phase === 'playing' ? (
        <Button
          ref={skipButtonRef}
          color="white"
          size="S"
          className="mt-2"
          onClick={(event) => {
            event.stopPropagation()
            skipAnimation()
          }}
        >
          연출 건너뛰기
        </Button>
      ) : null}

      {phase === 'badge' && badge ? (
        <BadgeCelebration
          badge={badge}
          onClose={() => {
            focusActions.current = true
            setPhase('done')
          }}
        />
      ) : null}

      {phase === 'done' ? (
        <>
          {badge ? (
            <div
              className={`flex items-center gap-3 rounded-card bg-accent-soft px-4 py-3 ${play('animate-rise-in')}`}
            >
              {badgeImage ? (
                <img
                  src={badgeImage}
                  alt=""
                  style={delay(150)}
                  className={`size-14 object-contain ${play('animate-pop-in')}`}
                />
              ) : (
                <Icon name="badge" size={28} className="text-ink" />
              )}
              <p className="font-display text-title-sm text-ink">
                {badge.name} 배지를 받았어요!
              </p>
            </div>
          ) : null}

          <div ref={actionsRef} className="mt-2 flex flex-col gap-3">
            {result.nextLessonId ? (
              <Link
                to={`/child/learn/lessons/${result.nextLessonId}`}
                className={`${linkButton} bg-primary text-ink`}
              >
                다음 레슨 하기
              </Link>
            ) : null}
            <Link
              to={backTo}
              state={
                result.alreadyCompleted
                  ? undefined
                  : ({
                      stampedLessonId: lessonId,
                      badgeEarned: Boolean(badge),
                    } satisfies StampState)
              }
              className={`${linkButton} ${result.nextLessonId ? 'bg-surface' : 'bg-primary'} text-ink`}
            >
              레슨 목록으로
            </Link>
          </div>
        </>
      ) : null}
    </section>
  )
}

/** 결과를 저장하는 동안, 저장에 실패했을 때 */
export function LessonResultPending({
  failed,
  onRetry,
}: {
  failed: boolean
  onRetry: () => void
}) {
  return (
    <section className="flex flex-col items-center gap-4 pt-24 text-center">
      <img src={totoCheer} alt="" className="h-40 w-auto" />
      <p className="font-display text-hero text-ink">
        {failed ? '결과를 저장하지 못했어요' : '결과를 저장하고 있어요'}
      </p>
      {failed ? (
        <>
          <p className="text-body text-ink-muted">
            인터넷을 확인하고 다시 눌러 주세요.
          </p>
          <Button className="mt-2" onClick={onRetry}>
            다시 저장하기
          </Button>
        </>
      ) : null}
    </section>
  )
}
