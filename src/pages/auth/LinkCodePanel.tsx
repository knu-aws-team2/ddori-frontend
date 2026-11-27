import { useEffect, useId, useRef, useState } from 'react'
import { formatRemaining } from '@/features/child-link/link-code'
import {
  messages,
  signupDoneMessages as m,
} from '@/features/child-link/messages'
import { useLinkCode } from '@/features/child-link/use-link-code'
import type { RegisteredChild } from '@/features/child-link/use-register-child'
import { Button } from '@/shared/ui/Button'
import { LinkCodeDigits } from '@/pages/auth/signup-done-parts'

// "복사했어요"를 보여 주는 시간
const COPIED_MS = 2000

type CopyResult = { code: string; ok: boolean }

/**
 * 연결 코드 복사. 결과는 그 코드에만 붙여, 새 코드를 받으면 "복사했어요"가 남지 않게 한다.
 * 복사 기능이 없거나(http, 오래된 브라우저) 거절되면 실패로 알린다.
 */
function useCopyCode(code: string | undefined) {
  const [result, setResult] = useState<CopyResult | null>(null)
  useEffect(() => {
    if (!result?.ok) return undefined
    const timer = window.setTimeout(() => setResult(null), COPIED_MS)
    return () => window.clearTimeout(timer)
  }, [result])
  const copy = async () => {
    if (!code) return
    try {
      await navigator.clipboard.writeText(code)
      setResult({ code, ok: true })
    } catch {
      setResult({ code, ok: false })
    }
  }
  const current = result && result.code === code ? result : null
  return { copy, copied: current?.ok === true, failed: current?.ok === false }
}

/**
 * S-05 둘째 단계. 등록한 아이의 연결 코드 6칸, 남은 시간, 만료 뒤 새 코드 받기.
 * 코드는 useLinkCode 의 상태에만 있다. 저장소, URL, 로그에 남기지 않고, 화면을 벗어나면 사라진다.
 * 아이가 바뀌면 부모가 key 로 새로 그린다.
 * 코드 복사 버튼은 아이 폰으로 메시지를 보내 넣게 할 때 쓴다. 클립보드에는 보호자가 눌렀을 때만 쓴다.
 */
export function LinkCodePanel({ child }: { child: RegisteredChild }) {
  const { issued, remainingMs, expired, notice, error, reissue, isPending } =
    useLinkCode(child.id, child.issued)
  const { copy, copied, failed } = useCopyCode(issued?.code)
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
          <div className="flex items-center justify-between gap-3">
            <p role="timer" className="text-body-sm font-bold text-ink">
              {m.remaining} {formatRemaining(remainingMs)}
            </p>
            <Button
              color="white"
              size="S"
              icon={copied ? 'check' : 'copy'}
              className="w-auto! shrink-0"
              onClick={() => void copy()}
            >
              {copied ? m.codeCopied : m.copyCode}
            </Button>
          </div>
          {/* 처음부터 두어야 스크린 리더가 복사 결과를 읽는다. 실패만 눈에 보이게 쓴다. 아래 새 코드 안내(status)와 섞이지 않게 aria-live 로 둔다. */}
          <p
            aria-live="polite"
            className={failed ? 'text-meta text-danger-strong' : 'sr-only'}
          >
            {copied ? m.codeCopiedStatus : failed ? m.copyFailed : ''}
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
