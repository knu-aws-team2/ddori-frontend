import { useMutation } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { homePathFor, startSession } from '@/entities/session'
import { loginChild } from '@/features/auth/api'
import { childLoginErrorView } from '@/features/auth/errors'
import {
  isCompleteLinkCode,
  normalizeLinkCode,
} from '@/features/auth/link-code-input'
import { childLoginMessages } from '@/features/auth/messages'

/**
 * S-03 아이 연결 코드 로그인. 입력한 코드는 이 훅의 상태에만 둔다. 저장소, URL, 로그, Query 캐시에 남기지 않는다.
 * setLinkCode 는 붙여 넣은 값에서 숫자 6자리만 남긴다. 입력칸에 maxLength 는 두지 않는다
 * (두면 "482-913" 을 붙여 넣을 때 브라우저가 먼저 잘라 숫자가 모자란다).
 * submit 은 실패하면 false 를 돌려준다. fieldError 가 있으면 화면은 코드 칸으로 초점을 옮긴다.
 */
export function useChildLogin() {
  const navigate = useNavigate()
  const [linkCode, setRawLinkCode] = useState('')
  const [fieldError, setFieldError] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  // 코드는 한 번만 쓸 수 있다. 상태가 다시 그려지기 전에 두 번 눌러도 한 번만 보낸다.
  const submittingRef = useRef(false)
  // 요청 값(코드)이 mutation 캐시에 남지 않게 한다.
  const login = useMutation({
    mutationFn: async (code: string) =>
      startSession((await loginChild({ linkCode: code })).accessToken),
    gcTime: 0,
  })

  function setLinkCode(input: string) {
    setRawLinkCode(normalizeLinkCode(input))
  }

  async function submit(): Promise<boolean> {
    if (submittingRef.current) return false
    setFieldError(null)
    setFormError(null)
    if (!isCompleteLinkCode(linkCode)) {
      setFieldError(childLoginMessages.incomplete)
      return false
    }
    submittingRef.current = true
    try {
      const session = await login.mutateAsync(linkCode)
      if (!session) {
        setFormError(childLoginMessages.unknown)
        return false
      }
      void navigate(homePathFor(session.role), { replace: true })
      return true
    } catch (error) {
      const view = childLoginErrorView(error)
      if (view.clearCode) setRawLinkCode('')
      setFieldError(view.fieldError)
      setFormError(view.formError)
      return false
    } finally {
      login.reset()
      submittingRef.current = false
    }
  }

  return {
    linkCode,
    setLinkCode,
    submit,
    isPending: login.isPending,
    fieldError,
    formError,
  }
}
