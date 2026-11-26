import { useMutation } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { loginAdmin, type AdminLoginRequest } from '@/entities/admin/api'
import { homePathFor, startSession } from '@/entities/session'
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
 * 관리자 로그인(/admin/login).
 * 성공 시 ADMIN 토큰을 저장하고 /admin 으로 이동한다.
 */
export function useAdminLogin() {
  const navigate = useNavigate()
  const [errors, setErrors] = useState(NO_ERRORS)
  const submittingRef = useRef(false)
  // 요청 값(비밀번호)이 mutation 캐시에 남지 않게 한다.
  const login = useMutation({
    mutationFn: async (body: AdminLoginRequest) =>
      startSession((await loginAdmin(body)).accessToken),
    gcTime: 0,
  })

  async function submit(
    values: AdminLoginRequest,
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
      if (!session || session.role !== 'ADMIN') {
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
