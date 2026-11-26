import { useRef, useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router'
import { loginScreenMessages } from '@/features/auth/messages'
import { readSignedUpLoginId } from '@/features/auth/signed-up-state'
import { useGuardianLogin } from '@/features/auth/use-guardian-login'
import {
  firstErrorField,
  LOGIN_FIELDS,
  type LoginField,
} from '@/features/auth/validation'
import { Button } from '@/shared/ui/Button'
import { TextInput } from '@/shared/ui/TextInput'

const m = loginScreenMessages.guardian

/**
 * S-02 보호자 로그인 폼. 검사, 요청, 이동은 useGuardianLogin 이 한다.
 * Figma 는 "이메일" 칸이지만 backend loginId 가 영문 소문자와 숫자 4~20자라 "아이디"로 둔다.
 * "비밀번호 찾기"는 backend API 가 없어 두지 않는다.
 */
export function GuardianLoginForm() {
  const location = useLocation()
  const { submit, isPending, fieldErrors, formError } = useGuardianLogin()
  // 가입은 됐지만 자동 로그인을 못 해 넘어온 경우 아이디를 채워 둔다.
  const [loginId, setLoginId] = useState(
    () => readSignedUpLoginId(location.state) ?? '',
  )
  const [password, setPassword] = useState('')
  const refs = useRef<Partial<Record<LoginField, HTMLInputElement | null>>>({})

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const view = await submit({ loginId, password })
    if (!view) return
    const field = firstErrorField(view.fieldErrors, LOGIN_FIELDS)
    if (field) refs.current[field]?.focus()
  }

  return (
    <form
      noValidate
      onSubmit={(event) => void handleSubmit(event)}
      className="flex flex-col gap-5"
    >
      <TextInput
        ref={(el) => {
          refs.current.loginId = el
        }}
        label={m.loginIdLabel}
        name="loginId"
        placeholder={m.loginIdPlaceholder}
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        value={loginId}
        onChange={(e) => setLoginId(e.target.value)}
        error={fieldErrors.loginId}
      />
      <TextInput
        ref={(el) => {
          refs.current.password = el
        }}
        label={m.passwordLabel}
        name="password"
        type="password"
        placeholder={m.passwordPlaceholder}
        autoComplete="current-password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        error={fieldErrors.password}
      />
      {formError && (
        <p role="alert" className="text-meta text-danger-strong">
          {formError}
        </p>
      )}
      <div className="flex flex-col items-center gap-2">
        <Button
          type="submit"
          color="pink"
          disabled={isPending}
          aria-busy={isPending || undefined}
        >
          {m.submit}
        </Button>
        <Link
          to="/signup"
          className="inline-flex min-h-11 items-center px-2 text-meta text-ink-muted underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-ink"
        >
          {m.signup}
        </Link>
      </div>
    </form>
  )
}
