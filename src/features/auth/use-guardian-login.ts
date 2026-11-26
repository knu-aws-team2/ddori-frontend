import { useMutation } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { homePathFor, startSession } from '@/entities/session'
import { loginGuardian, type GuardianLoginRequest } from '@/features/auth/api'
import {
  guardianLoginErrorView,
  type FormErrorView,
} from '@/features/auth/errors'
import { messages } from '@/features/auth/messages'
import { validateLogin, type LoginField } from '@/features/auth/validation'

const NO_ERRORS: FormErrorView<LoginField> = {
  fieldErrors: {},
  formError: null,
}

/**
 * S-02 보호자 로그인. submit 이 입력값을 검사하고, 로그인하면 토큰을 저장해 보호자 홈으로 간다.
 * 실패하면 fieldErrors, formError 를 채우고 같은 값을 돌려준다. 화면은 첫 번째로 틀린 칸(firstErrorField)으로 초점을 옮긴다.
 */
export function useGuardianLogin() {
  const navigate = useNavigate()
  const [errors, setErrors] = useState(NO_ERRORS)
  // 상태가 다시 그려지기 전에 두 번 눌러도 한 번만 보낸다.
  const submittingRef = useRef(false)
  // 요청 값(비밀번호)이 mutation 캐시에 남지 않게 한다.
  const login = useMutation({
    mutationFn: async (body: GuardianLoginRequest) =>
      startSession((await loginGuardian(body)).accessToken),
    gcTime: 0,
  })

  async function submit(
    values: GuardianLoginRequest,
  ): Promise<FormErrorView<LoginField> | null> {
    if (submittingRef.current) return null
    const invalid = validateLogin(values)
    if (Object.keys(invalid).length > 0) {
      const view = { fieldErrors: invalid, formError: null }
      setErrors(view)
      return view
    }
    setErrors(NO_ERRORS)
    submittingRef.current = true
    try {
      const session = await login.mutateAsync(values)
      if (!session) {
        const view = { fieldErrors: {}, formError: messages.unknown }
        setErrors(view)
        return view
      }
      void navigate(homePathFor(session.role), { replace: true })
      return NO_ERRORS
    } catch (error) {
      const view = guardianLoginErrorView(error)
      setErrors(view)
      return view
    } finally {
      login.reset()
      submittingRef.current = false
    }
  }

  return {
    submit,
    isPending: login.isPending,
    fieldErrors: errors.fieldErrors,
    formError: errors.formError,
  }
}
