import { useId, useRef, useState, type FormEvent } from 'react'
import { useSession } from '@/entities/session'
import { useAdminLogin } from '@/features/admin-auth/use-admin-login'
import { firstErrorField, type LoginField } from '@/features/auth/validation'
import totoImage from '@/shared/assets/characters/toto.png'

const ROLE_LABEL = {
  GUARDIAN: '보호자',
  CHILD: '아이',
  ADMIN: '관리자',
} as const

/** A-01 관리자 로그인(/admin/login). PC 웹 전용 화면. */
export function AdminLoginPage() {
  const session = useSession()
  const { submit, isPending, fieldErrors, formError } = useAdminLogin()
  const [loginId, setLoginId] = useState('')
  const [password, setPassword] = useState('')
  const loginIdRef = useRef<HTMLInputElement>(null)
  const passwordRef = useRef<HTMLInputElement>(null)
  const loginIdInputId = useId()
  const passwordInputId = useId()

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const result = await submit({ loginId: loginId.trim(), password })
    if (!result) return
    const first = firstErrorField(result.fieldErrors, [
      'loginId',
      'password',
    ] satisfies LoginField[])
    if (first === 'loginId') loginIdRef.current?.focus()
    if (first === 'password') passwordRef.current?.focus()
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-surface-sunken px-4 py-10">
      <main className="w-full max-w-md rounded-card bg-surface p-8 shadow-raised sm:p-10">
        <div className="flex items-center gap-2.5">
          <img
            src={totoImage}
            alt=""
            aria-hidden
            className="h-10 w-8.5 shrink-0 object-contain"
          />
          <span className="font-display text-hero leading-none text-ink">
            DDORI
          </span>
          <span className="rounded-full bg-info-soft px-2.5 py-1 text-caption font-bold text-info">
            관리자
          </span>
        </div>

        <h1 className="mt-4 text-heading font-bold tracking-tight text-ink">
          관리자 로그인
        </h1>

        {session && session.role !== 'ADMIN' ? (
          <p
            role="status"
            className="mt-4 rounded-sm border border-border bg-surface-muted px-3.5 py-2.5 text-meta text-ink-muted"
          >
            현재 {ROLE_LABEL[session.role]} 계정으로 로그인되어 있어요. 관리자로
            로그인하면 전환돼요.
          </p>
        ) : null}

        <form
          onSubmit={(event) => void handleSubmit(event)}
          noValidate
          className="mt-7 flex flex-col gap-5"
        >
          <div className="flex flex-col gap-2">
            <label
              htmlFor={loginIdInputId}
              className="text-meta font-bold text-ink"
            >
              아이디
            </label>
            <input
              ref={loginIdRef}
              id={loginIdInputId}
              name="loginId"
              type="text"
              autoComplete="username"
              value={loginId}
              onChange={(event) => setLoginId(event.target.value)}
              aria-invalid={fieldErrors.loginId ? true : undefined}
              aria-describedby={
                fieldErrors.loginId ? `${loginIdInputId}-error` : undefined
              }
              placeholder="관리자 아이디를 입력해 주세요"
              className={[
                'h-12 w-full rounded-sm border bg-surface-muted px-4 text-body text-ink transition-colors',
                'placeholder:text-ink-subtle focus:bg-surface focus:outline-none',
                fieldErrors.loginId
                  ? 'border-danger focus:border-danger'
                  : 'border-border focus:border-ink',
              ].join(' ')}
            />
            {fieldErrors.loginId ? (
              <p
                id={`${loginIdInputId}-error`}
                className="text-meta text-danger-strong"
              >
                {fieldErrors.loginId}
              </p>
            ) : null}
          </div>

          <div className="flex flex-col gap-2">
            <label
              htmlFor={passwordInputId}
              className="text-meta font-bold text-ink"
            >
              비밀번호
            </label>
            <input
              ref={passwordRef}
              id={passwordInputId}
              name="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              aria-invalid={fieldErrors.password ? true : undefined}
              aria-describedby={
                fieldErrors.password ? `${passwordInputId}-error` : undefined
              }
              placeholder="비밀번호를 입력해 주세요"
              className={[
                'h-12 w-full rounded-sm border bg-surface-muted px-4 text-body text-ink transition-colors',
                'placeholder:text-ink-subtle focus:bg-surface focus:outline-none',
                fieldErrors.password
                  ? 'border-danger focus:border-danger'
                  : 'border-border focus:border-ink',
              ].join(' ')}
            />
            {fieldErrors.password ? (
              <p
                id={`${passwordInputId}-error`}
                className="text-meta text-danger-strong"
              >
                {fieldErrors.password}
              </p>
            ) : null}
          </div>

          {formError ? (
            <p
              role="alert"
              className="rounded-sm bg-danger-subtle px-3.5 py-2.5 text-meta font-medium text-danger-strong"
            >
              {formError}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={isPending}
            className="mt-1 flex h-12.5 w-full cursor-pointer items-center justify-center rounded-sm bg-ink text-body font-bold text-surface transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isPending ? '로그인하는 중...' : '로그인'}
          </button>
        </form>

        <p className="mt-6 rounded-sm bg-surface-muted px-3.5 py-3 text-caption text-ink-muted">
          관리자 계정은 서버 설정으로만 발급돼요
        </p>
      </main>
    </div>
  )
}
