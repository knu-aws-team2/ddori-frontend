export type TextPart = { text: string; term: boolean }

/**
 * 원래 문자에서 단어 풀이가 있는 낱말을 찾아 나눈다. 화면은 term 인 조각을 강조한다.
 * 긴 낱말을 먼저 찾아서 "낙하물"이 "낙하"보다 먼저 잡힌다. 빈 낱말은 뺀다.
 */
export function splitByTerms(
  text: string,
  words: readonly (string | null | undefined)[],
): TextPart[] {
  const list = [
    ...new Set(words.map((word) => word?.trim() ?? '').filter(Boolean)),
  ].sort((a, b) => b.length - a.length)
  const parts: TextPart[] = []
  let plain = ''
  let index = 0
  while (index < text.length) {
    const hit = list.find((word) => text.startsWith(word, index))
    if (hit) {
      if (plain) parts.push({ text: plain, term: false })
      plain = ''
      parts.push({ text: hit, term: true })
      index += hit.length
    } else {
      plain += text[index]
      index += 1
    }
  }
  if (plain) parts.push({ text: plain, term: false })
  return parts
}
