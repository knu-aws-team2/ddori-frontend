import { useEffect, useRef, useState, type FormEvent } from 'react'
import { isCompleteLinkCode } from '@/features/auth/link-code-input'
import { loginScreenMessages } from '@/features/auth/messages'
import { useChildLogin } from '@/features/auth/use-child-login'
import { Button } from '@/shared/ui/Button'
import { CodeInput } from '@/shared/ui/CodeInput'

const m = loginScreenMessages.child

/**
 * S-03 아이 연결 코드 로그인 폼. 검사, 요청, 이동은 useChildLogin 이 한다.
 * 6칸을 다 채우면 바로 보내고, 연결하기 버튼으로도 보낼 수 있다. 같은 코드는 한 번만 보낸다(훅이 막는다).
 */
export function ChildLoginForm() {
  const { linkCode, setLinkCode, submit, isPending, fieldError, formError } =
    useChildLogin()
  const codeRef = useRef<HTMLDivElement>(null)
  // CodeInput 은 칸 값을 스스로 들고 있다. 훅이 코드를 비우면(틀린 코드) key 를 바꿔 빈 칸으로 다시 그린다.
  const [shownCode, setShownCode] = useState(linkCode)
  const [resetKey, setResetKey] = useState(0)
  if (linkCode !== shownCode) {
    setShownCode(linkCode)
    setResetKey((key) => key + 1)
  }
  // 6칸을 채운 그 순간에는 훅의 linkCode 가 아직 바뀌기 전이라, 다음 렌더에서 보낸다.
  const autoSubmitRef = useRef(false)
  // 실패할 때마다 늘린다. 빈 칸이 있으면 그 칸으로 초점을 옮긴다.
  const [failedAttempts, setFailedAttempts] = useState(0)

  async function send() {
    const ok = await submit()
    if (!ok) setFailedAttempts((n) => n + 1)
  }

  useEffect(() => {
    if (!autoSubmitRef.current || !isCompleteLinkCode(linkCode)) return
    autoSubmitRef.current = false
    void send()
    // send 는 이번 렌더의 linkCode 로 보낸다. linkCode 가 바뀔 때만 돈다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linkCode])

  useEffect(() => {
    if (failedAttempts === 0) return
    const empty = Array.from(
      codeRef.current?.querySelectorAll('input') ?? [],
    ).find((input) => input.value === '')
    empty?.focus()
  }, [failedAttempts])

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    autoSubmitRef.current = false
    void send()
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        {/* CodeInput 묶음이 같은 이름(aria-label)을 가지므로 보이는 라벨은 읽지 않는다. */}
        <p aria-hidden className="font-display text-label text-ink">
          {m.codeLabel}
        </p>
        <div ref={codeRef}>
          <CodeInput
            key={resetKey}
            label={m.codeLabel}
            defaultValue={linkCode}
            disabled={isPending}
            onChange={(code) => {
              setLinkCode(code)
              setShownCode(code)
            }}
            onComplete={() => {
              autoSubmitRef.current = true
            }}
          />
        </div>
        <p className="text-meta text-ink-muted">{m.codeHint}</p>
        {/* 오류가 생기기 전부터 있어야 스크린 리더가 바뀐 문구를 읽는다. */}
        <p
          aria-live="polite"
          className="text-meta text-danger-strong empty:hidden"
        >
          {fieldError}
        </p>
      </div>
      {formError && (
        <p role="alert" className="text-meta text-danger-strong">
          {formError}
        </p>
      )}
      <Button
        type="submit"
        color="green"
        disabled={isPending}
        aria-busy={isPending || undefined}
      >
        {m.submit}
      </Button>
    </form>
  )
}
