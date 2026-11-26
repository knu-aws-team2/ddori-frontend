import { useMutation } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { startSession, type Session } from '@/entities/session'
import {
  loginGuardian,
  signupGuardian,
  type GuardianSignupRequest,
} from '@/features/auth/api'
import {
  guardianSignupErrorView,
  type FormErrorView,
} from '@/features/auth/errors'
import { signedUpLoginState } from '@/features/auth/signed-up-state'
import { validateSignup, type SignupField } from '@/features/auth/validation'
import { paths } from '@/shared/lib/paths'

const NO_ERRORS: FormErrorView<SignupField> = {
  fieldErrors: {},
  formError: null,
}

/**
 * 가입한 뒤 같은 값으로 로그인한다. 가입만 되고 로그인이 안 되면 session 이 null 이다.
 * 가입이 실패하면 그 오류를 던진다.
 */
export async function signupAndLogin(
  body: GuardianSignupRequest,
): Promise<{ session: Session | null }> {
  await signupGuardian(body)
  try {
    const { accessToken } = await loginGuardian({
      loginId: body.loginId,
      password: body.password,
    })
    return { session: startSession(accessToken) }
  } catch {
    return { session: null }
  }
}

/**
 * S-04 보호자 회원가입. submit 이 입력값을 검사하고 가입한 뒤 자동으로 로그인해 S-05 가입 완료(/signup/done)로 간다.
 * 가입은 됐는데 로그인을 못 하면 보호자 로그인 화면으로 가고, 아이디는 history state 로 넘긴다(readSignedUpLoginId).
 * 실패하면 fieldErrors, formError 를 채우고 같은 값을 돌려준다.
 */
export function useGuardianSignup() {
  const navigate = useNavigate()
  const [errors, setErrors] = useState(NO_ERRORS)
  const submittingRef = useRef(false)
  // 요청 값(비밀번호)이 mutation 캐시에 남지 않게 한다.
  const signup = useMutation({ mutationFn: signupAndLogin, gcTime: 0 })

  async function submit(
    values: GuardianSignupRequest,
  ): Promise<FormErrorView<SignupField> | null> {
    if (submittingRef.current) return null
    const invalid = validateSignup(values)
    if (Object.keys(invalid).length > 0) {
      const view = { fieldErrors: invalid, formError: null }
      setErrors(view)
      return view
    }
    setErrors(NO_ERRORS)
    submittingRef.current = true
    try {
      const { session } = await signup.mutateAsync({
        loginId: values.loginId,
        password: values.password,
        name: values.name.trim(),
      })
      if (session) {
        void navigate(paths.signupDone, { replace: true })
      } else {
        void navigate(paths.guardianLogin, {
          replace: true,
          state: signedUpLoginState(values.loginId),
        })
      }
      return NO_ERRORS
    } catch (error) {
      const view = guardianSignupErrorView(error)
      setErrors(view)
      return view
    } finally {
      signup.reset()
      submittingRef.current = false
    }
  }

  return {
    submit,
    isPending: signup.isPending,
    fieldErrors: errors.fieldErrors,
    formError: errors.formError,
  }
}
