import { describe, expect, it } from 'vitest'
import { disasterTypeOf } from '@/entities/alert/disaster-type'

describe('disasterTypeOf', () => {
  it('아는 종류는 그 아이콘을 쓴다', () => {
    expect(disasterTypeOf('호우')).toEqual({ icon: '🌧', label: '호우' })
  })

  it.each([
    ['모르는 종류', '미세먼지', '미세먼지'],
    ['빈 값', '  ', '재난'],
    ['없는 값', undefined, '재난'],
    ['객체 속성 이름', '__proto__', '__proto__'],
  ])('%s 은 기본 아이콘을 쓴다', (_, type, label) => {
    expect(disasterTypeOf(type)).toEqual({ icon: '⚠', label })
  })
})
