// 입력 규칙은 backend SignupRequest 명세(pattern, 길이)와 같다. 서버도 같은 규칙으로 다시 검사한다.
const LOGIN_ID_PATTERN = /^[a-z0-9]{4,20}$/
// 공백 없는 ASCII(0x21~0x7E) 8~64자.
const PASSWORD_PATTERN = /^[\x21-\x7E]{8,64}$/
const NAME_MAX_LENGTH = 20

export type FieldErrors<Field extends string> = Partial<Record<Field, string>>

export type LoginField = 'loginId' | 'password'
export type SignupField = 'loginId' | 'password' | 'name'

/** 화면에 놓인 순서. 첫 번째로 틀린 칸을 고를 때 쓴다. */
export const LOGIN_FIELDS = ['loginId', 'password'] as const
export const SIGNUP_FIELDS = ['loginId', 'password', 'name'] as const

/** 화면 순서로 첫 번째로 틀린 칸. 화면은 이 칸으로 초점을 옮긴다. 없으면 null. */
export function firstErrorField<Field extends string>(
  errors: FieldErrors<Field>,
  fields: readonly Field[],
): Field | null {
  return fields.find((field) => errors[field]) ?? null
}

export function validateLogin(values: {
  loginId: string
  password: string
}): FieldErrors<LoginField> {
  const errors: FieldErrors<LoginField> = {}
  if (values.loginId === '') errors.loginId = '아이디를 입력해 주세요.'
  if (values.password === '') errors.password = '비밀번호를 입력해 주세요.'
  return errors
}

export function validateSignup(values: {
  loginId: string
  password: string
  name: string
}): FieldErrors<SignupField> {
  const errors: FieldErrors<SignupField> = {}
  if (!LOGIN_ID_PATTERN.test(values.loginId)) {
    errors.loginId = '아이디는 영문 소문자와 숫자로 4~20자여야 해요.'
  }
  if (!PASSWORD_PATTERN.test(values.password)) {
    errors.password = '비밀번호는 공백 없이 영문, 숫자, 기호로 8~64자여야 해요.'
  }
  const name = values.name.trim()
  if (name.length < 1 || name.length > NAME_MAX_LENGTH) {
    errors.name = '이름은 1~20자로 입력해 주세요.'
  }
  return errors
}

/** 서버가 준 필드 오류 중 이 폼에 있는 필드만 남긴다. */
export function pickFieldErrors<Field extends string>(
  fieldErrors: Readonly<Record<string, string>>,
  fields: readonly Field[],
): FieldErrors<Field> {
  const result: FieldErrors<Field> = {}
  for (const field of fields) {
    if (Object.hasOwn(fieldErrors, field)) result[field] = fieldErrors[field]
  }
  return result
}
