import { useEffect, useRef, type CSSProperties } from 'react'
import { badgeImageByCode } from '@/entities/badge/images'
import type { EarnedBadge } from '@/entities/training/api'
import { Button } from '@/shared/ui/Button'
import { Icon } from '@/shared/ui/Icon'

type BadgeCelebrationProps = {
  badge: EarnedBadge
  onClose: () => void
}

const CONFETTI_COLORS = [
  'bg-accent',
  'bg-primary',
  'bg-danger-muted',
  'bg-info',
  'bg-guardian',
]

/** 색종이 조각. 렌더링마다 바뀌지 않게 미리 정해 둔다. 둘레로 고르게 퍼지고 위쪽으로 조금 더 튄다. */
const CONFETTI = Array.from({ length: 22 }, (_, i) => {
  const angle = (i / 22) * Math.PI * 2 + (i % 2 ? 0.12 : -0.08)
  const distance = 110 + ((i * 37) % 70)
  return {
    style: {
      '--x': `${Math.round(Math.cos(angle) * distance)}px`,
      '--y': `${Math.round(Math.sin(angle) * distance - 50)}px`,
      '--r': `${((i * 67) % 540) - 270}deg`,
      animationDelay: `${250 + (i % 5) * 40}ms`,
    } as CSSProperties,
    color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
    shape: i % 3 === 0 ? 'h-3.5 w-2 rounded-xs' : 'size-2 rounded-full',
  }
})

/** 배지 둘레 반짝이 자리와 나오는 때 */
const SPARKLES = [
  { place: 'top-2 left-4', size: 26, delay: 650 },
  { place: 'top-8 right-2', size: 20, delay: 800 },
  { place: 'bottom-6 left-1', size: 18, delay: 950 },
  { place: 'right-5 bottom-2', size: 24, delay: 1100 },
]

/**
 * 새 배지를 받았을 때 결과 화면 위에 뜨는 축하 창(TRAIN-03).
 * 배지는 섹션마다 한 번만 받으므로 빛줄기, 반짝이, 색종이를 쓴다. 움직임을 줄이는 설정이면 배지와 빛줄기만 가만히 보인다.
 * 브라우저의 <dialog>.showModal() 로 열어 포커스를 가두고, "좋아요"나 Esc 로 닫는다. showModal 이 없는 환경(jsdom)에서는 open 속성으로 연다.
 */
export function BadgeCelebration({ badge, onClose }: BadgeCelebrationProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const onCloseRef = useRef(onClose)
  const image = badge.code ? badgeImageByCode[badge.code] : undefined

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (typeof dialog.showModal === 'function') {
      if (!dialog.open) dialog.showModal()
    } else {
      dialog.setAttribute('open', '')
    }
    return () => {
      if (typeof dialog.close === 'function' && dialog.open) dialog.close()
    }
  }, [])

  return (
    <dialog
      ref={ref}
      aria-labelledby="badge-celebration-title"
      aria-modal="true"
      onCancel={(event) => {
        event.preventDefault()
        onCloseRef.current()
      }}
      className={[
        'fixed inset-0 m-auto w-[calc(100vw-32px)] max-w-89.5 overflow-visible rounded-hero bg-surface p-0 text-ink shadow-raised',
        'animate-dialog-in motion-reduce:animate-none',
        'backdrop:bg-ink/60 backdrop:animate-fade-in motion-reduce:backdrop:animate-none',
      ].join(' ')}
    >
      <div className="relative flex flex-col items-center px-6 pt-6 pb-6 text-center">
        <div className="relative flex size-60 items-center justify-center">
          {/* 빛줄기: 가운데가 진하고 가장자리로 갈수록 흐려진다 */}
          <span
            aria-hidden
            className="absolute -inset-4 animate-rays rounded-full bg-[repeating-conic-gradient(var(--color-accent)_0deg_12deg,transparent_12deg_30deg)] mask-[radial-gradient(circle,black_25%,transparent_68%)] motion-reduce:animate-none"
          />
          <span
            aria-hidden
            className="absolute inset-10 rounded-full bg-accent-soft"
          />
          {SPARKLES.map((s) => (
            <span
              key={s.place}
              aria-hidden
              style={{ animationDelay: `${s.delay}ms` }}
              className={`absolute ${s.place} animate-twinkle text-accent motion-reduce:hidden`}
            >
              <Icon name="sparkle" size={s.size} />
            </span>
          ))}
          {/* 색종이는 배지 가운데에서 터진다 */}
          <span
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-1/2 motion-reduce:hidden"
          >
            {CONFETTI.map((piece, i) => (
              <span
                key={i}
                style={piece.style}
                className={`absolute -translate-1/2 animate-confetti ${piece.color} ${piece.shape}`}
              />
            ))}
          </span>
          {image ? (
            <img
              src={image}
              alt=""
              className="relative size-44 animate-badge-in object-contain motion-reduce:animate-none"
            />
          ) : (
            <span className="relative flex size-32 animate-badge-in items-center justify-center rounded-full border-4 border-accent bg-surface text-ink motion-reduce:animate-none">
              <Icon name="badge" size={56} />
            </span>
          )}
        </div>

        <p
          style={{ animationDelay: '650ms' }}
          className="mt-1 inline-flex animate-pop-in items-center gap-1 rounded-full bg-accent px-3 py-1 font-display text-card-title motion-reduce:animate-none"
        >
          <Icon name="sparkle" size={16} />새 배지
        </p>
        <h2
          id="badge-celebration-title"
          style={{ animationDelay: '800ms' }}
          className="mt-2 animate-rise-in font-display text-hero text-ink motion-reduce:animate-none"
        >
          {badge.name} 배지를 받았어요!
        </h2>
        <p
          style={{ animationDelay: '900ms' }}
          className="mt-1 animate-rise-in text-body text-ink-muted motion-reduce:animate-none"
        >
          홈의 &lsquo;내 배지&rsquo;에서 다시 볼 수 있어요.
        </p>
        <div
          style={{ animationDelay: '1050ms' }}
          className="mt-6 w-full animate-rise-in motion-reduce:animate-none"
        >
          <Button autoFocus onClick={() => onCloseRef.current()}>
            좋아요
          </Button>
        </div>
      </div>
    </dialog>
  )
}
