import { useEffect, useId, useRef } from 'react'
import type { QaSource } from '@/features/ask/api'
import { safeHttpUrl, sourceLabel } from '@/pages/child/ask-sources'
import { Button } from '@/shared/ui/Button'
import { Icon } from '@/shared/ui/Icon'

type AskSourcesSheetProps = {
  sources: QaSource[]
  onClose: () => void
}

/**
 * 또또 답변의 근거 출처와 원문 인용을 보여 주는 바텀시트.
 * 말풍선 안에서 펼치면 하단 TabBar 에 가리고 폭이 좁아져,
 * 브라우저의 <dialog>.showModal() 탑 레이어로 올려 TabBar 위에서 편하게 읽게 한다.
 */
export function AskSourcesSheet({ sources, onClose }: AskSourcesSheetProps) {
  const titleId = useId()
  const ref = useRef<HTMLDialogElement>(null)
  const onCloseRef = useRef(onClose)

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return

    const opener =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    if (typeof dialog.showModal === 'function') {
      if (!dialog.open) dialog.showModal()
    } else {
      dialog.setAttribute('open', '')
    }

    return () => {
      document.body.style.overflow = previousOverflow
      if (typeof dialog.close === 'function' && dialog.open) dialog.close()
      if (opener?.isConnected) opener.focus()
    }
  }, [])

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-modal="true"
      onCancel={(event) => {
        event.preventDefault()
        onCloseRef.current()
      }}
      onKeyDown={(event) => {
        if (
          event.key === 'Escape' &&
          typeof ref.current?.showModal !== 'function'
        ) {
          event.preventDefault()
          onCloseRef.current()
        }
      }}
      onClick={(event) => {
        // dialog 바깥 어두운 영역(::backdrop)을 누르면 시트를 닫는다.
        if (event.target === event.currentTarget) {
          onCloseRef.current()
        }
      }}
      className={[
        'fixed inset-x-0 top-auto bottom-0 mx-auto my-0 max-h-[82dvh] w-full max-w-app overflow-hidden rounded-t-hero border-0 bg-surface p-0 text-ink shadow-raised',
        'motion-safe:animate-sheet-up backdrop:bg-ink/50 motion-safe:backdrop:animate-fade-in',
      ].join(' ')}
    >
      <div className="flex max-h-[82dvh] flex-col">
        <span
          aria-hidden="true"
          className="mx-auto mt-3 h-1.5 w-11 shrink-0 rounded-full bg-border"
        />

        <div className="flex items-center justify-between gap-3 px-gutter pt-3 pb-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-sm bg-accent-soft text-ink">
              <Icon name="learn" size={22} />
            </span>
            <div className="min-w-0">
              <h2 id={titleId} className="font-display text-section text-ink">
                근거 자세히 보기
              </h2>
              <p className="text-caption text-ink-muted">
                국민행동요령에서 찾은 내용이에요
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="근거 창 닫기"
            onClick={onClose}
            className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-surface-sunken text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            <Icon name="close" size={20} />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-gutter py-2">
          <ul className="flex flex-col gap-3">
            {sources.map((source, index) => {
              const label = sourceLabel(source)
              const href = safeHttpUrl(source.sourceUrl)
              const quotes = (source.quotes ?? []).filter(
                (quote) => quote.trim().length > 0,
              )

              return (
                <li
                  key={`${source.fileName ?? label}-${index}`}
                  className="rounded-lg bg-primary-subtle p-4"
                >
                  {href ? (
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-11 items-center gap-1.5 font-display text-card-title text-tab-active underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                    >
                      {label}
                      <Icon name="arrow-right" size={16} />
                    </a>
                  ) : (
                    <p className="font-display text-card-title text-ink">
                      {label}
                    </p>
                  )}
                  {quotes.length > 0 ? (
                    <ul className="mt-2 flex flex-col gap-2">
                      {quotes.map((quote, quoteIndex) => (
                        <li
                          key={quoteIndex}
                          className="rounded-sm bg-surface px-3.5 py-2.5 text-body-sm leading-relaxed text-ink"
                        >
                          “{quote}”
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              )
            })}
          </ul>
        </div>

        <div className="shrink-0 px-gutter pt-3 pb-[calc(24px+env(safe-area-inset-bottom))]">
          <Button color="green" size="S" onClick={onClose}>
            닫기
          </Button>
        </div>
      </div>
    </dialog>
  )
}
