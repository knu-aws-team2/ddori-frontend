import { type CSSProperties, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { badgeImageByCode } from '@/entities/badge/images'
import {
  calculateLevelProgress,
  levelTitleOf,
  POINTS_PER_LEVEL,
} from '@/entities/child/level-progress'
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
 * 1) 히어로(또또, 제목, 만점) → 2) 보상 카드 → 포인트 숫자가 올라가며 레벨 막대에 노랑이 같이 차고, 숫자가 앉는다
 * → 3) 내 포인트(남색)가 노랑을 부드럽게 덮는다
 * → 4) 레벨업이면 카드가 한 번 커지고 LV 가 바뀌며, 막대가 비었다가 새 레벨만큼 다시 찬다
 * → 5) 새 배지가 있으면 축하 창 → 6) 배지 카드와 버튼
 * 화면이나 건너뛰기 버튼을 누르면 바로 끝 상태로 건너뛴다. 레슨 이동 버튼은 연출이 끝난 뒤에 나온다.
 */
const at = {
  toto: 120,
  title: 400,
  subtitle: 520,
  perfect: 800,
  reward: 1300,
  countUp: 1800,
  land: 2600,
} as const
const COUNT_MS = at.land - at.countUp
/** styles.css 의 reward-in(450ms), bar-absorb(500ms), bar-refill(400ms), pop-in(500ms) 길이 */
const RISE_MS = 450
const ABSORB_MS = 500
const REFILL_MS = 400
const POP_IN_MS = 500
/** 숫자가 커졌다가(styles.css 의 land) 앉기 시작하면 남색이 노랑을 덮기 시작한다 */
const ABSORB_AT = at.land + 200
/** 남색이 꽉 찬 막대를 다 덮으면 레벨이 오른다 */
const LEVEL_UP_AT = ABSORB_AT + ABSORB_MS
/** 보상 카드가 다 끝난 뒤 배지 창이나 버튼이 나오기 전 쉬는 시간 */
const REST_MS = 600

/** 막대 칸 안에서 채운 막대를 왼쪽으로 밀어 둔다. scaleX 와 달리 둥근 끝이 찌그러지지 않는다 */
const barShift = (current: number) =>
  `translateX(${(current / POINTS_PER_LEVEL) * 100 - 100}%)`

/** 채운 막대가 current 에 있게 한다. from 을 주면 bar-* 애니메이션이 그 위치에서 출발한다 */
const barStyle = (current: number, from?: number, delayMs = 0) =>
  ({
    transform: barShift(current),
    ...(from === undefined
      ? {}
      : { '--bar-from': barShift(from), animationDelay: `${delayMs}ms` }),
  }) as CSSProperties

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
  const totalPoints = result.totalPoints ?? 0
  const before = calculateLevelProgress(Math.max(0, totalPoints - earned))
  const after = calculateLevelProgress(totalPoints, result.level)
  const levelUp =
    result.leveledUp ??
    (earned > 0 && before.currentPoints + earned >= POINTS_PER_LEVEL)
  const afterPlay: Phase = badge ? 'badge' : 'done'
  // 보상 카드가 다 끝난 뒤(레벨업이면 막대가 다시 차고 LV 가 앉은 뒤) 잠깐 쉬고 다음으로 넘어간다.
  const playMs =
    (levelUp
      ? LEVEL_UP_AT + Math.max(REFILL_MS, POP_IN_MS)
      : earned > 0
        ? ABSORB_AT + ABSORB_MS
        : at.reward + RISE_MS) + REST_MS

  // 움직임을 줄이는 설정이면 처음부터 끝 상태(배지가 있으면 축하 창)를 보여 준다.
  const [animated] = useState(canAnimate)
  const [phase, setPhase] = useState<Phase>(animated ? 'playing' : afterPlay)
  const [skipped, setSkipped] = useState(false)
  // 레벨업이면 막대가 꽉 찬 뒤에야 새 레벨을 보여 준다. 레벨업이 아니면 처음부터 지금 레벨이다.
  const [levelReached, setLevelReached] = useState(!levelUp || !animated)
  const counted = useCountUp(earned, { delay: at.countUp, duration: COUNT_MS })
  const points = skipped ? earned : counted

  const shownLevel = levelReached ? after.level : Math.max(1, after.level - 1)
  const shownTitle = levelReached
    ? (result.levelTitle ?? levelTitleOf(shownLevel))
    : levelTitleOf(shownLevel)
  // 막대: 이번에 받은 포인트(노랑)가 숫자와 같이 찬 뒤, 내 포인트(남색)가 그 위를 덮는다.
  // 레벨이 오르면 노랑은 비우고 남색이 새 레벨 포인트만큼 다시 찬다.
  const leveledNow = levelUp && levelReached
  const startPoints = before.currentPoints
  const reachPoints = Math.min(startPoints + earned, POINTS_PER_LEVEL)
  const growing = earned > 0 && !leveledNow
  // 아래 글자는 숫자 세기를 따라간다
  const shownPoints = leveledNow
    ? after.currentPoints
    : Math.min(startPoints + points, POINTS_PER_LEVEL)
  const remaining = POINTS_PER_LEVEL - shownPoints
  // 연출 중에 레벨이 오른 순간에만 막대를 다시 채우고 LV 를 튀어나오게 한다.
  const playLevelUp = leveledNow && animated && !skipped

  useEffect(() => {
    if (levelReached) return
    const timer = setTimeout(() => setLevelReached(true), LEVEL_UP_AT)
    return () => clearTimeout(timer)
  }, [levelReached])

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
    setLevelReached(true)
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

      <div
        style={
          levelUp
            ? { animationDelay: `${at.reward}ms, ${LEVEL_UP_AT}ms` }
            : delay(at.reward)
        }
        className={`rounded-card bg-info-soft px-4 pt-3.5 pb-4 shadow-ledge-info ${
          leveledNow ? 'ring-2 ring-info ring-inset' : ''
        } ${play(levelUp ? 'animate-reward-level-up' : 'animate-reward-in')}`}
      >
        <dl className="flex items-start justify-between gap-3">
          <div>
            <dt className="text-meta text-ink-muted">받은 포인트</dt>
            <dd
              style={earned > 0 ? delay(at.land) : undefined}
              className={`mt-1 inline-block origin-left rounded-full bg-accent px-3 font-display text-hero text-ink tabular-nums ${
                earned > 0 ? play('animate-land') : ''
              }`}
            >
              +{points}P
            </dd>
          </div>
          <div className="text-right">
            <dt
              className={`text-meta ${leveledNow ? 'font-bold text-info' : 'text-ink-muted'}`}
            >
              {leveledNow ? '레벨이 올랐어요!' : '내 레벨'}
            </dt>
            <dd className="mt-1 font-display text-title-sm leading-normal text-info">
              <span
                key={shownLevel}
                className={`inline-block origin-right ${
                  playLevelUp ? play('animate-pop-in') : ''
                }`}
              >
                LV.{shownLevel} {shownTitle}
              </span>
            </dd>
          </div>
        </dl>

        <div
          role="progressbar"
          aria-label="다음 레벨까지 모은 포인트"
          aria-valuemin={0}
          aria-valuemax={POINTS_PER_LEVEL}
          aria-valuenow={after.currentPoints}
          aria-valuetext={`LV.${after.level}, 다음 레벨까지 ${after.remainingPoints}P`}
          className="relative mt-3 h-4 overflow-hidden rounded-full bg-surface inset-shadow-track"
        >
          <div
            style={
              growing
                ? barStyle(reachPoints, startPoints, at.countUp)
                : barStyle(leveledNow ? 0 : reachPoints)
            }
            className={`absolute inset-0 rounded-full bg-accent inset-shadow-fill ${
              growing ? play('animate-bar-grow') : ''
            }`}
          />
          <div
            key={playLevelUp ? 'refill' : 'base'}
            style={
              playLevelUp
                ? barStyle(after.currentPoints, 0)
                : growing
                  ? barStyle(reachPoints, startPoints, ABSORB_AT)
                  : barStyle(leveledNow ? after.currentPoints : reachPoints)
            }
            className={`absolute inset-0 rounded-full bg-info inset-shadow-fill ${
              playLevelUp
                ? play('animate-bar-refill')
                : growing
                  ? play('animate-bar-absorb')
                  : ''
            }`}
          />
        </div>
        <p
          aria-hidden
          className="mt-2 flex justify-between text-meta text-ink-muted tabular-nums"
        >
          <span>
            {remaining === 0 ? '레벨 업!' : `다음 레벨까지 ${remaining}P`}
          </span>
          <span>
            {shownPoints}/{POINTS_PER_LEVEL}P
          </span>
        </p>
      </div>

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
