import { useMutation } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { createChild } from '@/features/child-link/api'
import {
  readIssuedLinkCode,
  type IssuedLinkCode,
} from '@/features/child-link/link-code'
import { generalErrorMessage, messages } from '@/features/child-link/messages'
import {
  pickChildFieldErrors,
  validateChild,
  type ChildFieldErrors,
} from '@/features/child-link/validation'
import { ErrorCode, hasErrorCode, isApiError } from '@/shared/api/api-error'

export type RegisteredChild = {
  id: number
  name: string
  regionName: string
  /** 응답에 쓸 수 있는 코드가 없으면 null. 재발급(useLinkCode)으로 받는다. */
  issued: IssuedLinkCode | null
}

type Errors = { fieldErrors: ChildFieldErrors; formError: string | null }

const NO_ERRORS: Errors = { fieldErrors: {}, formError: null }

/**
 * S-05 아이 등록. submit 이 입력값(이름, 시도, 시군구)을 검사하고 아이를 등록한다.
 * 성공하면 등록한 아이와 첫 연결 코드를 돌려준다. 화면은 이 값을 화면 상태로만 들고 useLinkCode 에 넘긴다.
 * 실패하면 null 을 돌려주고 fieldErrors, formError 를 채운다. 지역 오류(regionName)는 useRegionPicker 의 regionErrorField 칸에 붙인다.
 */
export function useRegisterChild() {
  const [errors, setErrors] = useState(NO_ERRORS)
  const submittingRef = useRef(false)
  // 응답(코드)이 mutation 캐시에 남지 않게 한다.
  const create = useMutation({ mutationFn: createChild, gcTime: 0 })

  async function submit(values: {
    name: string
    sido: string
    regionName: string
  }): Promise<RegisteredChild | null> {
    if (submittingRef.current) return null
    const invalid = validateChild(values)
    if (Object.keys(invalid).length > 0) {
      setErrors({ fieldErrors: invalid, formError: null })
      return null
    }
    setErrors(NO_ERRORS)
    submittingRef.current = true
    try {
      const body = { name: values.name.trim(), regionName: values.regionName }
      const created = await create.mutateAsync(body)
      if (typeof created.id !== 'number') {
        // 등록은 됐지만 아이 id 를 몰라 여기서는 재발급할 수 없다.
        setErrors({ fieldErrors: {}, formError: messages.registeredWithoutId })
        return null
      }
      return {
        id: created.id,
        name: created.name ?? body.name,
        regionName: created.regionName ?? body.regionName,
        issued: readIssuedLinkCode(created),
      }
    } catch (error) {
      if (hasErrorCode(error, ErrorCode.INVALID_INPUT) && isApiError(error)) {
        const fieldErrors = pickChildFieldErrors(error.fieldErrors)
        setErrors({
          fieldErrors,
          formError:
            Object.keys(fieldErrors).length === 0
              ? messages.invalidInput
              : null,
        })
      } else {
        setErrors({ fieldErrors: {}, formError: generalErrorMessage(error) })
      }
      return null
    } finally {
      create.reset()
      submittingRef.current = false
    }
  }

  return {
    submit,
    isPending: create.isPending,
    fieldErrors: errors.fieldErrors,
    formError: errors.formError,
  }
}
