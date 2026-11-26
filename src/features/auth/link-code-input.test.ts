import { describe, expect, it } from 'vitest'
import {
  isCompleteLinkCode,
  normalizeLinkCode,
} from '@/features/auth/link-code-input'

describe('normalizeLinkCode', () => {
  it.each([
    ['012345', '012345'],
    [' 012 345 ', '012345'],
    ['012-345', '012345'],
    ['０１２３４５', '012345'],
    ['코드: 482913', '482913'],
    ['1234567', '123456'],
    ['abc', ''],
  ])('%s 는 %s 가 된다', (input, expected) => {
    expect(normalizeLinkCode(input)).toBe(expected)
  })
})

describe('isCompleteLinkCode', () => {
  it.each([
    ['012345', true],
    ['12345', false],
    ['', false],
  ])('%s 는 %s', (code, expected) => {
    expect(isCompleteLinkCode(code)).toBe(expected)
  })
})
