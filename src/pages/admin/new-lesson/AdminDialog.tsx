import { useEffect, useRef, type ReactNode } from 'react'

type AdminDialogProps = {
  /** 제목 요소의 id. aria-labelledby 로 잇는다 */
  labelledBy: string
  onClose: () => void
  className?: string
  children: ReactNode
}

/**
 * 관리자 화면의 모달. 브라우저의 <dialog>.showModal() 로 열어 포커스를 안에 가두고 뒤 화면을 막는다.
 * Esc 를 누르면 onClose 를 부른다. 열 때 포커스가 있던 요소로 닫은 뒤 돌아간다.
 * showModal 이 없는 환경(jsdom)에서는 open 속성으로만 연다.
 */
export function AdminDialog({
  labelledBy,
  onClose,
  className,
  children,
}: AdminDialogProps) {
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
    if (typeof dialog.showModal === 'function') {
      if (!dialog.open) dialog.showModal()
    } else {
      dialog.setAttribute('open', '')
    }
    return () => {
      if (typeof dialog.close === 'function' && dialog.open) dialog.close()
      // 화면에서 사라진 요소(예: 버린 후보의 버튼)로는 돌아가지 않는다.
      if (opener?.isConnected) opener.focus()
    }
  }, [])

  return (
    <dialog
      ref={ref}
      aria-labelledby={labelledBy}
      aria-modal="true"
      // Esc 로 닫힐 때 브라우저가 직접 닫지 않게 막고, 화면 상태로 닫는다.
      onCancel={(event) => {
        event.preventDefault()
        onCloseRef.current()
      }}
      // showModal 이 있으면 Esc 는 cancel 이벤트로 온다. 없는 환경에서만 키를 직접 받는다.
      onKeyDown={(event) => {
        if (
          event.key === 'Escape' &&
          typeof ref.current?.showModal !== 'function'
        ) {
          event.preventDefault()
          onCloseRef.current()
        }
      }}
      className={[
        'fixed inset-0 m-auto max-h-[calc(100dvh-48px)] w-[calc(100vw-32px)] overflow-y-auto rounded-card bg-surface p-0 text-ink shadow-[0_24px_56px_rgb(17_24_39/0.24)]',
        'backdrop:bg-ink/55 motion-safe:animate-sheet-up',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {children}
    </dialog>
  )
}
