import type { ReactNode } from 'react'
import toto from '@/shared/assets/characters/toto.png'

type BubbleProps = {
  /** 말풍선 안 내용. 글자는 Jua 18px로 보인다 */
  children: ReactNode
  /** 말풍선 아래에 덧붙이는 작은 줄(예: 근거 태그) */
  footer?: ReactNode
  className?: string
}

/**
 * Figma Bubble/아이(48:177). 왼쪽에 또또, 오른쪽에 연두 말풍선.
 * 폭은 부모 폭 전체(콘텐츠 폭 342px).
 */
export function Bubble({ children, footer, className }: BubbleProps) {
  return (
    <div
      className={['flex items-end gap-2', className].filter(Boolean).join(' ')}
    >
      <img
        src={toto}
        alt="또또"
        className="h-19.25 w-16 shrink-0 object-contain"
      />
      <div className="min-w-0 flex-1 rounded-lg rounded-bl-[4px] bg-primary-soft px-4 py-3">
        <div className="font-display text-title-sm leading-snug text-ink">
          {children}
        </div>
        {footer ? <div className="mt-1.5">{footer}</div> : null}
      </div>
    </div>
  )
}
