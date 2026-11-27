import { type ComponentProps, useState } from 'react'
import checkImage from '@/shared/assets/response/check.png'
import sirenImage from '@/shared/assets/response/siren.png'
import { Icon } from '@/shared/ui/Icon'

export type ResponseKind = 'ok' | 'help' | 'call119'

type ToggleProps = Omit<ComponentProps<'button'>, 'children'> & {
  kind: 'ok' | 'help'
  /** 아이가 이 응답을 고른 뒤의 상태. aria-pressed로 알린다 */
  pressed?: boolean
}

type CallProps = Omit<ComponentProps<'a'>, 'href' | 'children'> & {
  kind: 'call119'
}

type ResponseButtonProps = ToggleProps | CallProps

const theme = {
  ok: {
    label: '괜찮아요!',
    image: checkImage,
    bg: 'bg-success-soft',
    pressedBg: 'bg-success-muted',
    circle: 'bg-success-muted',
    // Figma 글자 색(#4BCC34)은 연두 배경 위 대비가 1.9:1 이라 도와줘요(danger-strong)처럼 진한 초록을 쓴다
    text: 'text-success-strong',
    // Figma 화살표 색(#3FAE4A)은 토큰이 없어서 success로 맞췄다
    arrow: 'text-success',
  },
  help: {
    label: '도와줘요!',
    image: sirenImage,
    bg: 'bg-danger-soft',
    pressedBg: 'bg-danger-muted',
    circle: 'bg-danger-muted',
    text: 'text-danger-strong',
    arrow: 'text-danger',
  },
  call119: {
    label: '119 전화하기',
    image: sirenImage,
    bg: 'bg-danger-soft',
    pressedBg: 'bg-danger-muted',
    circle: 'bg-danger-muted',
    text: 'text-danger-strong',
    arrow: 'text-danger',
  },
} as const

const baseClass = [
  'flex w-full items-center gap-3.5 rounded-response py-2.5 pr-3.5 pl-2.5 text-left',
  // 퀴즈 보기(QuestionCard)와 같은 눌림. 움직임 줄이기면 작아지지 않고 색만 넘어간다
  'cursor-pointer transition-[scale,background-color] duration-150 ease-snappy',
  'active:scale-[0.97] motion-reduce:active:scale-100',
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink',
].join(' ')

function Content({ kind, pressed }: { kind: ResponseKind; pressed: boolean }) {
  const t = theme[kind]
  // 보는 동안 눌림으로 바뀌었을 때만 체크가 톡 튀어나온다(StepCard 와 같다). 처음부터 눌림이면 움직이지 않는다.
  const [prevPressed, setPrevPressed] = useState(pressed)
  const [popCheck, setPopCheck] = useState(false)
  if (pressed !== prevPressed) {
    setPrevPressed(pressed)
    setPopCheck(pressed)
  }
  return (
    <>
      <span
        className={`flex size-13 shrink-0 items-center justify-center rounded-full ${t.circle}`}
      >
        <img src={t.image} alt="" className="size-8.5 object-contain" />
      </span>
      <span
        className={`min-w-0 flex-1 font-display text-response leading-normal ${t.text}`}
      >
        {t.label}
      </span>
      <span className="flex size-8.5 shrink-0 items-center justify-center rounded-full bg-surface">
        <Icon
          key={pressed ? 'check' : 'arrow-right'}
          name={pressed ? 'check' : 'arrow-right'}
          size={20}
          className={
            pressed && popCheck
              ? `${t.arrow} animate-icon-pop [animation-delay:0ms] motion-reduce:animate-none`
              : t.arrow
          }
        />
      </span>
    </>
  )
}

/**
 * Figma Button/응답 (74:2503 괜찮아요, 74:2504 도와줘요, 74:2517 119 전화하기).
 * 높이 72px, 폭은 부모 폭 전체.
 * Figma에 눌림 변형이 없어서, pressed면 배경을 아이콘 원 색으로 진하게 하고 화살표를 체크로 바꾼다.
 */
export function ResponseButton(props: ResponseButtonProps) {
  if (props.kind === 'call119') {
    const { kind, className, ...rest } = props
    const t = theme[kind]
    return (
      // 실제로 전화가 걸림, 데모 촬영 때 주의
      <a
        href="tel:119"
        data-kind={kind}
        className={[baseClass, t.bg, className].filter(Boolean).join(' ')}
        {...rest}
      >
        <Content kind={kind} pressed={false} />
      </a>
    )
  }

  const { kind, pressed = false, type = 'button', className, ...rest } = props
  const t = theme[kind]
  return (
    <button
      type={type}
      aria-pressed={pressed}
      data-kind={kind}
      className={[
        baseClass,
        pressed ? t.pressedBg : t.bg,
        'disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    >
      <Content kind={kind} pressed={pressed} />
    </button>
  )
}
