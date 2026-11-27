import { describe, expect, it } from 'vitest'
import type { Shelter } from '@/entities/shelter/api'
import { kakaoDirectionsUrl } from '@/features/shelters/directions'

const base: Shelter = {
  id: 1,
  name: '산격초등학교',
  address: '대구광역시 북구 산격로10길 14',
  latitude: 35.8944,
  longitude: 128.607,
  type: '운동장',
}

describe('카카오맵 길찾기 링크', () => {
  it('한글 이름을 인코딩하고 대피소 좌표를 붙인다', () => {
    expect(kakaoDirectionsUrl(base)).toBe(
      `https://map.kakao.com/link/to/${encodeURIComponent('산격초등학교')},35.8944,128.607`,
    )
  })

  it('이름 안의 공백은 인코딩하고, 쉼표는 구분자라 공백으로 바꾼다', () => {
    const url = kakaoDirectionsUrl({
      ...base,
      name: '하늘공원, 북문 광장',
    })
    expect(url).toBe(
      'https://map.kakao.com/link/to/%ED%95%98%EB%8A%98%EA%B3%B5%EC%9B%90%20%EB%B6%81%EB%AC%B8%20%EA%B4%91%EC%9E%A5,35.8944,128.607',
    )
    // 이름과 위도, 경도 사이의 쉼표 두 개만 남는다.
    expect(url?.split(',')).toHaveLength(3)
  })

  it('이름이 없으면 대피소로 쓴다', () => {
    expect(kakaoDirectionsUrl({ ...base, name: undefined })).toBe(
      `https://map.kakao.com/link/to/${encodeURIComponent('대피소')},35.8944,128.607`,
    )
  })

  it('좌표가 없거나 숫자가 아니면 null 이다', () => {
    expect(kakaoDirectionsUrl({ ...base, latitude: undefined })).toBeNull()
    expect(kakaoDirectionsUrl({ ...base, longitude: Number.NaN })).toBeNull()
  })
})
