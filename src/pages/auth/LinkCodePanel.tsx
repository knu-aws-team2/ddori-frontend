import { useEffect, useId, useRef } from 'react'
import { formatRemaining } from '@/features/child-link/link-code'
import {
  messages,
  signupDoneMessages as m,
} from '@/features/child-link/messages'
import { useLinkCode } from '@/features/child-link/use-link-code'
import type { RegisteredChild } from '@/features/child-link/use-register-child'
import { Button } from '@/shared/ui/Button'
import { LinkCodeDigits } from '@/pages/auth/signup-done-parts'

/**
 * S-05 둘째 단계. 등록한 아이의 연결 코드 6칸, 남은 시간, 만료 뒤 새 코드 받기.
 * 코드는 useLinkCode 의 상태에만 있다. 저장소, URL, 로그에 남기지 않고, 화면을 벗어나면 사라진다.
 * 아이가 바뀌면 부모가 key 로 새로 그린다.
 */
export function LinkCodePanel({ child }: { child: RegisteredChild }) {
  const { issued, remainingMs, expired, notice, error, reissue, isPending } =
    useLinkCode(child.id, child.issued)
  const labelId = useId()
  const sectionRef = useRef<HTMLElement>(null)

  // 등록 폼이 사라져 초점을 잃지 않게, 나타날 때 코드 묶음으로 옮긴다.
  useEffect(() => {
    sectionRef.current?.focus()
  }, [])

  return (
    <section
      ref={sectionRef}
      tabIndex={-1}
      aria-labelledby={labelId}
      className="flex flex-col gap-3 focus:outline-none"
    >
      <h2 id={labelId} className="font-display text-label text-ink">
        {m.codeLabel}
      </h2>
      {issued ? (
        <>
          <div role="group" aria-labelledby={labelId}>
            <LinkCodeDigits code={issued.code} />
          </div>
          <p role="timer" className="text-body-sm font-bold text-ink">
            {m.remaining} {formatRemaining(remainingMs)}
          </p>
          <p className="text-meta text-ink-muted">{m.codeHint}</p>
        </>
      ) : (
        <>
          {!error && (
            <p className="text-body-sm text-ink">
              {expired ? messages.expired : messages.noLinkCode}
            </p>
          )}
          <Button
            color="white"
            size="S"
            disabled={isPending}
            aria-busy={isPending || undefined}
            onClick={() => void reissue()}
          >
            {m.newCode}
          </Button>
        </>
      )}
      {/* 처음부터 두어야 스크린 리더가 바뀐 문구를 읽는다. */}
      <p role="status" className="text-meta text-ink-muted empty:hidden">
        {notice}
      </p>
      {error && (
        <p role="alert" className="text-meta text-danger-strong">
          {error}
        </p>
      )}
    </section>
  )
}
