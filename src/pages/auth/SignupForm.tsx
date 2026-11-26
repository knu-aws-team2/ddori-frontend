import { useId, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { signupScreenMessages as m } from '@/features/auth/messages'
import { useGuardianSignup } from '@/features/auth/use-guardian-signup'
import {
  firstErrorField,
  validateSignup,
  type FieldErrors,
  type SignupField,
} from '@/features/auth/validation'
import { paths } from '@/shared/lib/paths'
import { Button } from '@/shared/ui/Button'
import { ConsentCheckbox } from '@/shared/ui/ConsentCheckbox'
import { TextInput } from '@/shared/ui/TextInput'

const CONSENTS = [
  { key: 'terms', label: m.consentTerms },
  { key: 'privacy', label: m.consentPrivacy },
  { key: 'location', label: m.consentLocation },
] as const
type ConsentKey = (typeof CONSENTS)[number]['key']
type Consents = Record<ConsentKey, boolean>

const NO_CONSENTS: Consents = { terms: false, privacy: false, location: false }

type ScreenField = SignupField | 'passwordConfirm'
/** 화면에 놓인 순서. 첫 번째로 틀린 칸으로 초점을 옮길 때 쓴다. */
const SCREEN_FIELDS = [
  'name',
  'loginId',
  'password',
  'passwordConfirm',
] as const

/** 화면에서만 검사하는 값(비밀번호 확인, 동의)이 틀려 보내지 않았을 때 보여 줄 오류. */
type BlockedView = {
  fieldErrors: FieldErrors<ScreenField>
  consent: string | null
}

/**
 * S-04 보호자 회원가입 폼. 아이디, 비밀번호, 이름 검사와 요청, 이동(/signup/done)은 useGuardianSignup 이 한다.
 * 시안과 다른 점(backend 가입은 loginId, password, name 만 받는다):
 * - "이메일" 칸은 "아이디"로 둔다(S-02 로그인과 같다).
 * - "휴대폰 번호" 칸은 backend 에 없어 두지 않는다.
 * - "비밀번호 확인"과 동의 3개는 화면에서만 검사하고 서버로 보내지 않는다(동의 API 가 없다).
 */
export function SignupForm() {
  const { submit, isPending, fieldErrors, formError } = useGuardianSignup()
  const [name, setName] = useState('')
  const [loginId, setLoginId] = useState('')
  const [password, setPassword] = useState('')
  const [passwordConfirm, setPasswordConfirm] = useState('')
  const [consents, setConsents] = useState(NO_CONSENTS)
  const [blocked, setBlocked] = useState<BlockedView | null>(null)
  const fieldRefs = useRef<
    Partial<Record<ScreenField, HTMLInputElement | null>>
  >({})
  const consentRefs = useRef<
    Partial<Record<ConsentKey, HTMLInputElement | null>>
  >({})
  const consentErrorId = useId()

  const allConsented = CONSENTS.every(({ key }) => consents[key])
  // 보내지 않고 막았으면 그때 검사한 값을, 보냈으면 훅이 준 값을 보여 준다.
  const shownFieldErrors: FieldErrors<ScreenField> =
    blocked?.fieldErrors ?? fieldErrors
  const consentError = blocked?.consent ?? null

  function focusFirstError(
    errors: FieldErrors<ScreenField>,
    consentFailed: boolean,
  ) {
    const field = firstErrorField(errors, SCREEN_FIELDS)
    if (field) {
      fieldRefs.current[field]?.focus()
      return
    }
    if (consentFailed) {
      const unchecked = CONSENTS.find(({ key }) => !consents[key])
      if (unchecked) consentRefs.current[unchecked.key]?.focus()
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isPending) return
    const values = { loginId, password, name }
    const mismatch = passwordConfirm !== password
    if (mismatch || !allConsented) {
      const errors: FieldErrors<ScreenField> = validateSignup(values)
      if (mismatch) errors.passwordConfirm = m.passwordMismatch
      setBlocked({
        fieldErrors: errors,
        consent: allConsented ? null : m.consentRequired,
      })
      focusFirstError(errors, !allConsented)
      return
    }
    setBlocked(null)
    const view = await submit(values)
    if (view) focusFirstError(view.fieldErrors, false)
  }

  function setAll(checked: boolean) {
    setConsents({ terms: checked, privacy: checked, location: checked })
  }

  return (
    <form
      noValidate
      onSubmit={(event) => void handleSubmit(event)}
      className="flex flex-col gap-4"
    >
      <TextInput
        ref={(el) => {
          fieldRefs.current.name = el
        }}
        label={m.nameLabel}
        name="name"
        placeholder={m.namePlaceholder}
        autoComplete="name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        error={shownFieldErrors.name}
      />
      <TextInput
        ref={(el) => {
          fieldRefs.current.loginId = el
        }}
        label={m.loginIdLabel}
        name="loginId"
        placeholder={m.loginIdPlaceholder}
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        value={loginId}
        onChange={(e) => setLoginId(e.target.value)}
        error={shownFieldErrors.loginId}
      />
      <TextInput
        ref={(el) => {
          fieldRefs.current.password = el
        }}
        label={m.passwordLabel}
        name="password"
        type="password"
        placeholder={m.passwordPlaceholder}
        autoComplete="new-password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        error={shownFieldErrors.password}
      />
      <TextInput
        ref={(el) => {
          fieldRefs.current.passwordConfirm = el
        }}
        label={m.passwordConfirmLabel}
        name="passwordConfirm"
        type="password"
        placeholder={m.passwordConfirmPlaceholder}
        autoComplete="new-password"
        value={passwordConfirm}
        onChange={(e) => setPasswordConfirm(e.target.value)}
        error={shownFieldErrors.passwordConfirm}
      />

      <fieldset className="flex flex-col gap-1 rounded-card bg-guardian-soft px-4 py-3">
        <legend className="sr-only">{m.consentLegend}</legend>
        <ConsentCheckbox
          checked={allConsented}
          onChange={(e) => setAll(e.target.checked)}
        >
          <span className="font-bold">{m.consentAll}</span>
        </ConsentCheckbox>
        <hr className="border-guardian-muted" />
        {CONSENTS.map(({ key, label }) => (
          <ConsentCheckbox
            key={key}
            ref={(el) => {
              consentRefs.current[key] = el
            }}
            checked={consents[key]}
            onChange={(e) =>
              setConsents((prev) => ({ ...prev, [key]: e.target.checked }))
            }
            aria-invalid={consentError && !consents[key] ? true : undefined}
            aria-describedby={consentError ? consentErrorId : undefined}
          >
            <span className="text-body-sm">{label}</span>
          </ConsentCheckbox>
        ))}
        {consentError && (
          <p id={consentErrorId} className="text-meta text-danger-strong">
            {consentError}
          </p>
        )}
      </fieldset>

      {!blocked && formError && (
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
        <p className="flex items-center text-meta text-ink-muted">
          {m.hasAccount}
          <Link
            to={paths.guardianLogin}
            className="inline-flex min-h-11 items-center px-2 font-bold text-ink underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-ink"
          >
            {m.login}
          </Link>
        </p>
      </div>
    </form>
  )
}
