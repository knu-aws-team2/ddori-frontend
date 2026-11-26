import { describe, expect, it } from 'vitest'
import { splitByTerms } from '@/features/child-alerts/highlight-terms'

describe('splitByTerms', () => {
  it('단어 풀이가 있는 낱말을 나눠 표시한다', () => {
    expect(splitByTerms('규모 3.5 지진 발생', ['규모'])).toEqual([
      { text: '규모', term: true },
      { text: ' 3.5 지진 발생', term: false },
    ])
  })

  it('긴 낱말을 먼저 찾고, 같은 낱말은 모두 표시한다', () => {
    expect(splitByTerms('낙하물과 낙하, 낙하물', ['낙하', '낙하물'])).toEqual([
      { text: '낙하물', term: true },
      { text: '과 ', term: false },
      { text: '낙하', term: true },
      { text: ', ', term: false },
      { text: '낙하물', term: true },
    ])
  })

  it('빈 낱말은 무시하고, 낱말이 없으면 한 조각이다', () => {
    expect(splitByTerms('지진', ['', '  ', null, undefined])).toEqual([
      { text: '지진', term: false },
    ])
    expect(splitByTerms('', ['규모'])).toEqual([])
  })
})
