import { childLoginMessages, messages } from '@/features/auth/messages'
import {
  LOGIN_FIELDS,
  pickFieldErrors,
  SIGNUP_FIELDS,
  type FieldErrors,
  type LoginField,
  type SignupField,
} from '@/features/auth/validation'
import { ErrorCode, isApiError } from '@/shared/api/api-error'

// API 오류를 화면에 보여 줄 모양(입력칸 오류, 폼 전체 오류)으로 바꾼다. 분기는 detail 문구가 아니라 code 로 한다.

export type FormErrorView<Field extends string> = {
  fieldErrors: FieldErrors<Field>
  formError: string | null
}

/** 입력칸이나 code 로 따로 안내하지 않는 오류의 문구. */
function generalErrorMessage(error: unknown): string {
  if (isApiError(error) && error.kind === 'network') return messages.network
  return messages.unknown
}

/** INVALID_INPUT 의 필드 오류를 입력칸에 붙인다. 이 폼에 없는 필드뿐이면 폼 전체 오류로 보여 준다. */
function invalidInputView<Field extends string>(
  fieldErrors: Readonly<Record<string, string>>,
  fields: readonly Field[],
): FormErrorView<Field> {
  const picked = pickFieldErrors(fieldErrors, fields)
  return {
    fieldErrors: picked,
    formError: Object.keys(picked).length === 0 ? messages.invalidInput : null,
  }
}

export function guardianLoginErrorView(
  error: unknown,
): FormErrorView<LoginField> {
  if (isApiError(error) && error.code === ErrorCode.INVALID_CREDENTIALS) {
    // 아이디와 비밀번호 중 어느 쪽이 틀렸는지 알리지 않는다.
    return { fieldErrors: {}, formError: messages.invalidCredentials }
  }
  if (isApiError(error) && error.code === ErrorCode.INVALID_INPUT) {
    return invalidInputView(error.fieldErrors, LOGIN_FIELDS)
  }
  return { fieldErrors: {}, formError: generalErrorMessage(error) }
}

export function guardianSignupErrorView(
  error: unknown,
): FormErrorView<SignupField> {
  if (isApiError(error) && error.code === ErrorCode.DUPLICATE_LOGIN_ID) {
    return {
      fieldErrors: { loginId: messages.duplicateLoginId },
      formError: null,
    }
  }
  if (isApiError(error) && error.code === ErrorCode.INVALID_INPUT) {
    return invalidInputView(error.fieldErrors, SIGNUP_FIELDS)
  }
  return { fieldErrors: {}, formError: generalErrorMessage(error) }
}

export type ChildLoginErrorView = {
  /** 연결 코드 칸에 붙일 오류. */
  fieldError: string | null
  formError: string | null
  /** 같은 코드를 다시 보내지 않도록 입력칸을 비운다. */
  clearCode: boolean
}

export function childLoginErrorView(error: unknown): ChildLoginErrorView {
  if (isApiError(error) && error.code === ErrorCode.INVALID_LINK_CODE) {
    return {
      fieldError: childLoginMessages.invalidLinkCode,
      formError: null,
      clearCode: true,
    }
  }
  if (isApiError(error) && error.code === ErrorCode.INVALID_INPUT) {
    return {
      fieldError: childLoginMessages.invalidInput,
      formError: null,
      clearCode: false,
    }
  }
  return {
    fieldError: null,
    formError:
      isApiError(error) && error.kind === 'network'
        ? childLoginMessages.network
        : childLoginMessages.unknown,
    clearCode: false,
  }
}
