import { type ReactNode, useCallback, useState } from 'react'
import riri from '@/shared/assets/characters/riri.png'
import ririUrgent from '@/shared/assets/characters/riri-urgent.png'
import toto from '@/shared/assets/characters/toto.png'
import totoCheer from '@/shared/assets/characters/toto-cheer.png'
import totoEvacuate from '@/shared/assets/characters/toto-evacuate.png'
import { Icon, type IconName } from '@/shared/ui/Icon'

export type HeroCharacter =
  'toto' | 'toto-evacuate' | 'toto-cheer' | 'riri' | 'riri-urgent'
export type HeroTone = 'green' | 'red' | 'danger' | 'pink' | 'yellow'
export type HeroMotion = 'alert' | 'urgent' | 'hello' | 'cheer'

type HeroCardBaseProps = {
  /** 캐릭터 그림. 그림마다 Figma 크기와 위치가 달라서 이름으로 고른다 */
  character: HeroCharacter
  /**
   * 카드 배경과 원 색. 초록(아이 평상시, 완료), 빨강(재난 알림), 진한 빨강(보호자 긴급), 분홍(보호자), 노랑(Figma에 없음).
   * 캐릭터와 따로 고를 수 있다(예: 리리 + 초록)
   */
  tone: HeroTone
  /** 제목. \n 으로 줄을 바꾼다 */
  title: string
  /** 제목 아래 설명. 없으면 그리지 않는다 */
  description?: string
  /** 오른쪽 위 작은 아이콘 배지. label은 스크린 리더가 읽는 이름(예: 지진) */
  badge?: { icon: IconName; label: string }
  /**
   * 움직임(#109). 넘기지 않으면 움직이지 않는다.
   * - `alert`: 카드가 살짝 커지며 나타난 뒤 원이 3번 퍼지고 멈춘다(재난 알림)
   * - `urgent`: 카드는 그대로 두고 원만 3번 퍼진다(보호자 화면이 긴급으로 바뀜, #125)
   * - `hello`: 원이 한 번 옅게 퍼진다(평상시 첫 방문, 보호자 화면이 응답대기나 안전으로 바뀜)
   * - `cheer`: 캐릭터가 한 번 뛰고 원이 한 번 옅게 퍼진다(괜찮아요 뒤)
   */
  motion?: HeroMotion
  /**
   * 바꾸면 퍼지는 원만 처음부터 다시 퍼진다. 카드는 다시 그리지 않아서 색이 바뀌는 모습이 그대로 보인다.
   * 같은 motion 을 다시 틀 때 쓴다(예: 보호자 화면에서 응답대기 → 안전).
   */
  replayKey?: number
  className?: string
}

// figureAction 은 그림 칸 옆 빈 곳에 두므로 그림이 작을 때(compact)만 들어간다. 큰 그림 칸 옆에 두면 카드 밖으로 잘린다
type HeroCardProps = HeroCardBaseProps &
  (
    | {
        /**
         * 그림 칸을 작게(약 0.62배, 높이 700px 이하 화면에서는 약 0.36배) 그린다. 재난 알림(K-02, K-03)에서
         * 괜찮아요, 도와줘요 버튼이 첫 화면에 들어오도록 쓴다. 그림 안의 위치와 크기는 그대로 두고 칸 전체를 줄인다.
         */
        compact: true
        /**
         * 그림 칸 오른쪽 아래, 제목 문장 바로 위 자리(K-02 스피커, #160).
         * 문장 오른쪽 끝 위라 "이 문장을 읽어 준다"가 드러나고, 글자를 가리지 않으며 카드 높이도 그대로다.
         * 그림 칸 옆의 빈 곳을 쓰므로 compact 와 함께 쓴다. Figma 는 카드 왼쪽 위에 두지만 문장과 떨어져 보여서 옮겼다.
         */
        figureAction?: ReactNode
      }
    | { compact?: false; figureAction?: never }
  )

/*
 * 그림 칸(266×277) 안에서의 Figma 크기와 위치.
 * 37:1085 toto, 55:1498 toto-evacuate, 55:1934 toto-cheer, 43:219 riri
 */
const characters: Record<HeroCharacter, { src: string; className: string }> = {
  toto: { src: toto, className: 'top-8 left-9.5 h-57.75 w-48.25' },
  'toto-evacuate': {
    src: totoEvacuate,
    className: 'top-3 left-0 h-70.25 w-58.75',
  },
  'toto-cheer': {
    src: totoCheer,
    className: 'top-2.75 left-5.5 h-66.5 w-55.5',
  },
  riri: { src: riri, className: 'top-8 left-7.75 h-61 w-51.25' },
  // 보호자 긴급(P-04)의 놀라서 달리는 리리(#155). Figma 에는 아직 없는 그림이라 그림 칸 가운데에 발끝까지 들어가게 둔다
  'riri-urgent': {
    src: ririUrgent,
    className: 'top-0.5 left-3 h-68 w-60.5',
  },
}

/*
 * 퍼지는 원. 재난 알림은 카드가 나타난 뒤(result-in 450ms) 두 개가 반 박자 차이로 퍼진다.
 * 긴급(urgent)은 나타나는 카드가 없어서 soft 와 같은 200ms 뒤에 같은 반 박자(900ms) 차이로 퍼진다.
 * 나머지는 하나가 토큰의 delay(200ms) 뒤에 한 번 퍼진다.
 */
const ripples: Record<HeroMotion, { className: string; delays: string[] }> = {
  alert: { className: 'animate-hero-ripple', delays: ['450ms', '1350ms'] },
  urgent: { className: 'animate-hero-ripple', delays: ['200ms', '1100ms'] },
  hello: { className: 'animate-hero-ripple-soft', delays: [''] },
  cheer: { className: 'animate-hero-ripple-soft', delays: [''] },
}

const tones: Record<HeroTone, { card: string; circle: string }> = {
  green: { card: 'bg-success-status', circle: 'bg-primary' },
  red: { card: 'bg-danger-hero', circle: 'bg-danger-muted' },
  // Figma P-04(55:1814) 진한 빨강. 글자는 다른 카드처럼 ink 로 둔다(흰 글자는 3.0:1 이라 설명 글이 읽기 어렵다)
  danger: { card: 'bg-danger', circle: 'bg-danger-muted' },
  // Figma 원 색은 #FF8CB7 이지만 토큰이 없어서 guardian(#FC93BB)으로 맞췄다
  pink: { card: 'bg-guardian-muted', circle: 'bg-guardian' },
  // Figma에 없는 색. 요청으로 추가했고 기존 노랑 토큰으로 맞췄다
  yellow: { card: 'bg-accent-soft', circle: 'bg-accent' },
}

// tone 이 바뀌면(보호자 화면의 응답대기 → 안전, 긴급) 카드와 원 색이 한 프레임에 바뀌지 않고 넘어간다.
// 큰 면의 색이라 버튼보다 길게 400ms, 색 전환이라 ease 를 쓴다. 움직임이 아니라 움직임 줄이기에서도 둔다.
const toneTransition = 'transition-[background-color] duration-400 ease-[ease]'

/**
 * 화면 위쪽의 "원 배경 + 캐릭터 + 제목, 설명" 카드.
 * Figma 37:1085(아이 평상시), 55:1498(재난 알림), 55:1934(괜찮아요 완료), 43:219(보호자).
 * 폭은 부모 폭 전체(콘텐츠 폭 342px).
 */
export function HeroCard({
  character,
  tone,
  title,
  description,
  badge,
  motion,
  replayKey = 0,
  figureAction,
  compact = false,
  className,
}: HeroCardProps) {
  const c = characters[character]
  const t = tones[tone]
  const ripple = motion ? ripples[motion] : null
  // 그림을 다 받은 뒤에 보인다(#146). 받는 중에는 위쪽부터 그려져 잘린 것처럼 보이기 때문이다.
  // 받은 그림의 src 를 기억해서, 캐릭터가 바뀌면 새 그림을 받을 때까지 다시 숨긴다.
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null)
  const loaded = loadedSrc === c.src
  // 캐시에 있던 그림은 load 이벤트보다 먼저 다 받아져 있을 수 있다. 붙는 순간 확인해 처음부터 보이게 한다.
  const checkLoaded = useCallback(
    (img: HTMLImageElement | null) => {
      if (img?.complete && img.naturalWidth > 0) setLoadedSrc(c.src)
    },
    [c.src],
  )
  return (
    <section
      data-tone={tone}
      className={[
        'relative flex w-full flex-col items-center overflow-hidden rounded-hero px-9.5 text-center text-ink',
        compact ? 'py-2' : 'py-6',
        t.card,
        toneTransition,
        motion === 'alert' && 'animate-result-in motion-reduce:animate-none',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {/* 퍼지는 원은 그림 칸 밖에 둬서 칸(266×277)이 아니라 카드의 둥근 테두리에서 잘린다 */}
      {/* compact 는 zoom 으로 칸의 레이아웃 크기까지 줄인다(transform scale 은 자리를 그대로 차지한다) */}
      {/* figureAction 은 zoom 밖에 둬서 그림 칸과 함께 줄지 않는다 */}
      {/* 높이 700px 이하에서는 더 줄여 응답 버튼이 탭바 위에 들어오게 한다(#154) */}
      <div className="relative shrink-0">
        <div
          data-hero-figure
          className={`relative h-69.25 w-66.5 shrink-0 ${compact ? '[zoom:0.62] [@media(max-height:700px)]:[zoom:0.36]' : ''}`}
        >
          {ripple?.delays.map((delay, index) => (
            <span
              key={`${motion}-${replayKey}-${index}`}
              aria-hidden
              data-hero-ripple
              style={delay ? { animationDelay: delay } : undefined}
              className={`absolute top-0 left-3.75 size-59.25 rounded-full opacity-0 ${t.circle} ${ripple.className} motion-reduce:animate-none`}
            />
          ))}
          <div
            className={
              motion === 'cheer'
                ? 'relative size-full'
                : 'relative size-full overflow-hidden'
            }
          >
            <span
              data-hero-circle
              className={`absolute top-0 left-3.75 size-59.25 rounded-full ${t.circle} ${toneTransition}`}
            />
            <img
              ref={checkLoaded}
              src={c.src}
              alt=""
              data-character={character}
              data-loaded={loaded}
              // 캐릭터가 바뀐 직후 앞 그림의 load 가 늦게 와도 새 그림으로 치지 않도록, 이벤트가 난 그림의 src 를 쓴다.
              onLoad={(event) =>
                setLoadedSrc(event.currentTarget.getAttribute('src'))
              }
              className={`absolute max-w-none object-contain ${c.className} ${
                loaded ? 'opacity-100' : 'opacity-0'
              } transition-opacity duration-300 ease-[ease] motion-reduce:transition-none ${
                motion === 'cheer'
                  ? 'animate-toto-hop motion-reduce:animate-none'
                  : ''
              }`}
            />
            {badge && (
              <span
                role="img"
                aria-label={badge.label}
                className="absolute top-3.75 left-48.75 flex items-center justify-center rounded-full bg-danger p-2.5"
              >
                <Icon name={badge.icon} size={26} className="text-surface" />
              </span>
            )}
          </div>
        </div>
        {figureAction && (
          <div
            data-hero-figure-action
            className="absolute bottom-2.5 left-full z-10 ml-2"
          >
            {figureAction}
          </div>
        )}
      </div>

      <h2 className="w-67.5 font-display text-hero whitespace-pre-line">
        {title}
      </h2>
      {description && (
        <p className="w-61.5 text-label leading-[1.45] font-medium">
          {description}
        </p>
      )}
    </section>
  )
}
