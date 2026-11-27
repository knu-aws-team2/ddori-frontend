import type { ReactNode } from 'react'
import toto from '@/shared/assets/characters/toto.png'
import totoCheer from '@/shared/assets/characters/toto-cheer.png'

/**
 * 또또 반응. 기본은 `idle`(지금 모습 그대로)이라 넘기지 않은 화면은 바뀌지 않는다.
 * - `cheer`: 응원하는 또또로 바뀌어 한 번 뛴다.
 * - `oops`: 고개를 갸웃한 채로 있는다.
 */
export type TotoMood = 'idle' | 'cheer' | 'oops'

type BubbleProps = {
  /** 말풍선 안 내용. 글자는 Jua 18px로 보인다 */
  children: ReactNode
  /** 말풍선 아래에 덧붙이는 작은 줄(예: 근거 태그) */
  footer?: ReactNode
  mood?: TotoMood
  className?: string
  /** 말풍선 몸통(연두 칸)에만 붙는 클래스. 또또 그림은 그대로 두고 말풍선만 움직일 때 쓴다 */
  bodyClassName?: string
  /** 말풍선 몸통만 다시 마운트해야 할 때(`@starting-style` 재실행 등) 넘긴다 */
  bodyKey?: string | number
}

const moodClass: Record<TotoMood, string> = {
  idle: '',
  cheer: 'animate-toto-hop motion-reduce:animate-none',
  oops: 'origin-bottom animate-toto-tilt motion-reduce:animate-none',
}

/**
 * Figma Bubble/아이(48:177). 왼쪽에 또또, 오른쪽에 연두 말풍선.
 * 폭은 부모 폭 전체(콘텐츠 폭 342px).
 */
export function Bubble({
  children,
  footer,
  mood = 'idle',
  className,
  bodyClassName,
  bodyKey,
}: BubbleProps) {
  return (
    <div
      className={['flex items-end gap-2', className].filter(Boolean).join(' ')}
    >
      <img
        src={mood === 'cheer' ? totoCheer : toto}
        alt="또또"
        data-mood={mood}
        className={`h-19.25 w-16 shrink-0 object-contain ${moodClass[mood]}`}
      />
      <div
        key={bodyKey}
        className={[
          'min-w-0 flex-1 rounded-lg rounded-bl-[4px] bg-primary-soft px-4 py-3',
          bodyClassName,
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <div className="font-display text-title-sm leading-snug text-ink">
          {children}
        </div>
        {footer ? <div className="mt-1.5">{footer}</div> : null}
      </div>
    </div>
  )
}
