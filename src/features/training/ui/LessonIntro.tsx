import {
  type RefObject,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from 'react'
import { playSectionFx } from '@/features/training/lesson-intro-fx'
import { getSectionMeta } from '@/features/training/section-meta'
import { canAnimate } from '@/shared/lib/motion'
import { Icon } from '@/shared/ui/Icon'

/** 인트로가 스스로 걷히기까지(ms) */
export const INTRO_MS = 1500
/** 배지가 튀어나와 앉은 뒤(pop-in 500ms) 재난 연출을 시작한다 */
const FX_AT = 520
/** 레슨 이름이 이름표 자리로 내려앉는 시간. 눌러서 넘기면 더 빨리 간다 */
const LEAVE_MS = 380
const LEAVE_FAST_MS = 240
/** styles.css 의 --ease-glide. 화면 안에서 자리를 옮길 때 쓴다 */
const EASE_GLIDE = 'cubic-bezier(0.77, 0, 0.175, 1)'

type LessonIntroProps = {
  sectionCode: string
  /** 재난 이름. 섹션 목록을 아직 못 받았으면 빼고 보여 준다 */
  group?: string
  step: number
  title: string
  /** 레슨 이름이 내려앉을 이름표(LessonTag)의 제목 */
  targetRef: RefObject<HTMLElement | null>
  /** 걷히기 시작할 때. 이때 문제가 들어온다 */
  onLeave: () => void
  /** 다 걷혔을 때. 이때 인트로를 내린다 */
  onDone: () => void
}

/**
 * 아직 끝내지 않은 레슨에 들어갈 때 잠깐 보여 주는 인트로(TRAIN-02, #153).
 * 섹션 배지와 레슨 이름을 크게 보여 주고, 재난별 연출을 한 번 한다.
 * 시작 버튼은 따로 없다. 1.5초 뒤 스스로 걷히거나, 화면 어디를 눌러도 바로 걷힌다.
 * 걷힐 때 레슨 이름이 진행 막대 아래 이름표 자리로 내려앉아, 같은 이름이 이어진다는 걸 보여 준다.
 * 움직임을 줄이는 설정이면 연출 없이 보여 주고, 걷힐 때도 바로 사라진다.
 */
export function LessonIntro({
  sectionCode,
  group,
  step,
  title,
  targetRef,
  onLeave,
  onDone,
}: LessonIntroProps) {
  const meta = getSectionMeta(sectionCode)
  const label = `${group ? `${group} ` : ''}${step}번째 레슨`
  const [animated] = useState(
    () => canAnimate() && typeof Element.prototype.animate === 'function',
  )
  const leaving = useRef(false)
  const stopFx = useRef<() => void>(() => {})
  const backdropRef = useRef<HTMLSpanElement>(null)
  const badgeRef = useRef<HTMLSpanElement>(null)
  const fxLayerRef = useRef<HTMLSpanElement>(null)
  const chipRef = useRef<HTMLSpanElement>(null)
  const titleRef = useRef<HTMLSpanElement>(null)
  const hintRef = useRef<HTMLSpanElement>(null)

  function leave(fast: boolean) {
    if (leaving.current) return
    leaving.current = true
    stopFx.current()
    onLeave()

    const title = titleRef.current
    const target = targetRef.current
    if (!animated || !title || !target) {
      onDone()
      return
    }

    // 큰 레슨 이름을 이름표 제목 자리까지 옮기며 줄인다. 글꼴이 같아서 글자 크기 비율만큼 줄이면 겹친다.
    const duration = fast ? LEAVE_FAST_MS : LEAVE_MS
    const from = title.getBoundingClientRect()
    const to = target.getBoundingClientRect()
    const scale =
      parseFloat(getComputedStyle(target).fontSize) /
      parseFloat(getComputedStyle(title).fontSize)
    title.style.transformOrigin = '0 0'
    const move = title.animate(
      [
        { transform: 'none' },
        {
          transform: `translate(${to.left - from.left}px, ${to.top - from.top}px) scale(${scale})`,
        },
      ],
      { duration, easing: EASE_GLIDE, fill: 'forwards' },
    )
    // 나머지는 이름보다 먼저 빠르게 사라지고, 바탕은 이름이 움직이는 동안 걷힌다.
    for (const el of [badgeRef.current, chipRef.current, hintRef.current]) {
      el?.animate(
        [
          { opacity: 1, transform: 'none' },
          { opacity: 0, transform: 'translateY(-8px)' },
        ],
        { duration: 160, easing: 'ease-in', fill: 'forwards' },
      )
    }
    backdropRef.current?.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration,
      delay: 60,
      easing: 'ease-in',
      fill: 'forwards',
    })
    void move.finished.then(onDone, onDone)
  }

  const leaveByTime = useEffectEvent(() => leave(false))
  useEffect(() => {
    const timer = setTimeout(leaveByTime, INTRO_MS)
    return () => clearTimeout(timer)
  }, [])

  useEffect(() => {
    if (!animated) return
    let stop = () => {}
    const timer = setTimeout(() => {
      const layer = fxLayerRef.current
      const badge = badgeRef.current
      if (!layer || !badge) return
      stop = playSectionFx(sectionCode, {
        layer,
        badge,
        letters: [
          ...(titleRef.current?.querySelectorAll<HTMLElement>(
            '[data-letter]',
          ) ?? []),
        ],
      })
    }, FX_AT)
    const cancel = () => {
      clearTimeout(timer)
      stop()
      stop = () => {}
    }
    stopFx.current = cancel
    return cancel
  }, [animated, sectionCode])

  // 화면 전체가 하나의 버튼이다. 읽어 주는 이름에 레슨 이름이 들어 있어서 안의 그림과 글자는 숨긴다.
  return (
    <button
      type="button"
      onClick={() => leave(true)}
      aria-label={`${label} ${title}, 누르면 바로 시작해요`}
      className="fixed inset-0 z-30 mx-auto flex w-full max-w-app cursor-pointer flex-col items-center justify-center px-gutter pb-24 text-center focus-visible:outline-3 focus-visible:-outline-offset-8 focus-visible:outline-ink"
    >
      {/* 바탕은 첫 화면부터 불투명하게 깐다. 투명에서 서서히 나타나게 하면 그동안 뒤의 진행 막대와 이름표가
          비쳐, 문제 화면이 잠깐 보였다가 인트로가 덮는 것처럼 보인다. 기기가 바빠 첫 프레임 뒤가 늦으면 더 오래 보인다 */}
      <span
        ref={backdropRef}
        aria-hidden
        className={`absolute inset-0 ${meta.tint}`}
      />
      <span aria-hidden className="relative grid h-48 w-60 place-items-center">
        <span ref={badgeRef} className="relative">
          <span className="block animate-pop-in motion-reduce:animate-none">
            {meta.badge.image ? (
              <img
                src={meta.badge.image}
                alt=""
                className="size-39 object-contain"
              />
            ) : (
              <span
                className={`flex size-32 items-center justify-center rounded-full bg-surface ${meta.ink}`}
              >
                <Icon name={meta.icon} size={56} />
              </span>
            )}
          </span>
        </span>
        {/* 연출 조각은 배지 앞에 그린다(빗줄기가 배지 위로 떨어지고 불씨가 배지 앞으로 올라간다).
            빗줄기는 배지 둘레 밖으로 넘치지 않게 자르고, 위쪽은 흐리게 시작한다 */}
        <span
          ref={fxLayerRef}
          className={`pointer-events-none absolute inset-0 ${
            sectionCode === 'WATER' ? 'overflow-hidden mask-t-from-75%' : ''
          }`}
        />
      </span>
      <span
        ref={chipRef}
        aria-hidden
        className="relative mt-4 inline-flex animate-rise-in items-center gap-1.5 rounded-full bg-surface py-1.5 pr-4 pl-3 font-display text-card-title text-ink motion-reduce:animate-none"
        style={{ animationDelay: '120ms' }}
      >
        <Icon name={meta.icon} size={20} className={meta.ink} />
        {label}
      </span>
      <span
        aria-hidden
        className="relative mt-2.5 animate-rise-in motion-reduce:animate-none"
        style={{ animationDelay: '180ms' }}
      >
        <span
          ref={titleRef}
          className="inline-block font-display text-[34px] leading-tight text-balance text-ink"
        >
          {/* 지진 연출이 글자를 하나씩 흔들 수 있게 한 글자씩 나눈다. 낱말 가운데서 줄이 바뀌지 않게 낱말로 묶는다 */}
          {title.split(' ').map((word, w) => (
            <span key={w}>
              {w > 0 ? ' ' : null}
              <span className="inline-block whitespace-nowrap">
                {Array.from(word).map((char, i) => (
                  <span key={i} data-letter className="inline-block">
                    {char}
                  </span>
                ))}
              </span>
            </span>
          ))}
        </span>
      </span>
      <span
        ref={hintRef}
        aria-hidden
        className="absolute inset-x-0 bottom-[calc(36px+env(safe-area-inset-bottom))] animate-rise-in text-body-sm text-ink motion-reduce:animate-none"
        style={{ animationDelay: '400ms' }}
      >
        화면을 누르면 바로 시작해요
      </span>
    </button>
  )
}
