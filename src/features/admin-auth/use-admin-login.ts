import { useMutation } from '@tanstack/react-query'
import { useLayoutEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { loginAdmin, type AdminLoginRequest } from '@/entities/admin/api'
import { homePathFor, startSession } from '@/entities/session'
import {
  guardianLoginErrorView,
  type FormErrorView,
} from '@/features/auth/errors'
import { messages } from '@/features/auth/messages'
import { validateLogin, type LoginField } from '@/features/auth/validation'
import { getAccessToken, subscribeAccessToken } from '@/shared/api/access-token'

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
  const { key: locationKey } = useLocation()
  const [errors, setErrors] = useState(NO_ERRORS)
  const pendingLogin = useRef<AbortController | null>(null)

  // 화면을 떠나거나 다른 히스토리 항목으로 이동하면 이전 로그인을 취소한다.
  useLayoutEffect(() => {
    return () => pendingLogin.current?.abort()
  }, [locationKey])

  // 요청 값(비밀번호)이 mutation 캐시에 남지 않게 한다.
  const login = useMutation({
    mutationFn: ({
      body,
      signal,
    }: {
      body: AdminLoginRequest
      signal: AbortSignal
    }) => loginAdmin(body, signal),
    gcTime: 0,
  })

  async function submit(
    values: AdminLoginRequest,
  ): Promise<FormErrorView<LoginField> | null> {
    if (pendingLogin.current) return null
    const invalid = validateLogin(values)
    if (Object.keys(invalid).length > 0) {
      const view = { fieldErrors: invalid, formError: null }
      setErrors(view)
      return view
    }
    setErrors(NO_ERRORS)
    const controller = new AbortController()
    pendingLogin.current = controller
    const previousToken = getAccessToken()
    const sessionChanged = () => getAccessToken() !== previousToken
    const ignoreResult = () => controller.signal.aborted || sessionChanged()
    const stopWatchingSession = subscribeAccessToken(() => {
      if (sessionChanged()) controller.abort()
    })

    try {
      const { accessToken } = await login
        .mutateAsync({ body: values, signal: controller.signal })
        .finally(stopWatchingSession)
      if (ignoreResult()) return null
      const session = startSession(accessToken, 'ADMIN')
      if (!session) {
        const view = { fieldErrors: {}, formError: messages.unknown }
        setErrors(view)
        return view
      }
      void navigate(homePathFor(session.role), { replace: true })
      return NO_ERRORS
    } catch (error) {
      if (ignoreResult()) return null
      const view = guardianLoginErrorView(error)
      setErrors(view)
      return view
    } finally {
      login.reset()
      pendingLogin.current = null
    }
  }

  return {
    submit,
    isPending: login.isPending,
    fieldErrors: errors.fieldErrors,
    formError: errors.formError,
  }
}
