// 아이가 입력하거나 붙여 넣은 연결 코드를 다룬다.
// 코드는 숫자 6자리 문자열이다. 앞자리 0 을 지키려고 숫자로 바꾸지 않는다.
export const LINK_CODE_LENGTH = 6
const LINK_CODE_PATTERN = /^\d{6}$/

/**
 * 입력값에서 숫자만 남겨 앞에서부터 6자리까지 돌려준다.
 * 전각 숫자(０-９)는 반각으로 바꾸고, 공백·하이픈 같은 다른 글자는 버린다.
 */
export function normalizeLinkCode(input: string): string {
  return input
    .normalize('NFKC')
    .replace(/[^0-9]/g, '')
    .slice(0, LINK_CODE_LENGTH)
}

export function isCompleteLinkCode(code: string): boolean {
  return LINK_CODE_PATTERN.test(code)
}
