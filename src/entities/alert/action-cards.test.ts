import { describe, expect, it } from 'vitest'
import { sortActionCards } from '@/entities/alert/action-cards'

describe('sortActionCards', () => {
  it('step 순서로 두고, step 이 없으면 받은 순서대로 뒤에 둔다', () => {
    expect(
      sortActionCards([
        { step: 2, text: '둘' },
        { text: '번호 없음 1' },
        { step: 1, text: '하나' },
        { text: '번호 없음 2' },
      ]),
    ).toEqual([
      { step: 1, text: '하나' },
      { step: 2, text: '둘' },
      { step: null, text: '번호 없음 1' },
      { step: null, text: '번호 없음 2' },
    ])
  })

  it('글이 없거나 비어 있는 카드는 뺀다', () => {
    expect(
      sortActionCards([
        { step: 1 },
        { step: 2, text: '  ' },
        { step: 3, text: '셋' },
      ]),
    ).toEqual([{ step: 3, text: '셋' }])
  })

  it.each([undefined, null, []])('%s 이면 빈 배열이다', (cards) => {
    expect(sortActionCards(cards)).toEqual([])
  })
})
