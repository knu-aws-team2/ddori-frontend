// 입력 규칙은 backend ChildCreateRequest 명세(이름 공백 아님·20자 이하, 지역은 목록 안)와 같다.
const NAME_MAX_LENGTH = 20

export type ChildField = 'name' | 'regionName'
export type ChildFieldErrors = Partial<Record<ChildField, string>>

export function validateChild(values: {
  name: string
  sido: string
  regionName: string
}): ChildFieldErrors {
  const errors: ChildFieldErrors = {}
  const name = values.name.trim()
  if (name.length < 1 || name.length > NAME_MAX_LENGTH) {
    errors.name = '이름은 1~20자로 입력해 주세요.'
  }
  if (values.sido === '') errors.regionName = '시도를 골라 주세요.'
  else if (values.regionName === '') errors.regionName = '시군구를 골라 주세요.'
  return errors
}

/** 서버가 준 필드 오류 중 이 폼에 있는 필드만 남긴다. */
export function pickChildFieldErrors(
  fieldErrors: Readonly<Record<string, string>>,
): ChildFieldErrors {
  const result: ChildFieldErrors = {}
  for (const field of ['name', 'regionName'] as const) {
    if (Object.hasOwn(fieldErrors, field)) result[field] = fieldErrors[field]
  }
  return result
}
