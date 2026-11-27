import type { Shelter } from '@/entities/shelter/api'

const KAKAO_MAP_DIRECTIONS_BASE = 'https://map.kakao.com/link/to/'
const FALLBACK_NAME = '대피소'

/**
 * 카카오맵 길찾기 링크(https://map.kakao.com/link/to/<이름>,<위도>,<경도>)를 만든다.
 * 휴대폰에서는 카카오맵 앱이나 웹 길찾기 화면이 열린다.
 *
 * 개인정보: 링크에는 대피소 이름과 좌표만 넣는다. 아이의 현재 위치는 URL 에 넣지 않고,
 * 출발지는 지도 앱이 정한다.
 *
 * 쉼표는 카카오 링크에서 이름과 좌표를 나누는 구분자라, 이름 안의 쉼표는 공백으로 바꾼다.
 * 좌표가 없으면 길을 안내할 수 없어 null 을 돌려준다.
 */
export function kakaoDirectionsUrl(shelter: Shelter): string | null {
  const { latitude, longitude } = shelter
  if (
    typeof latitude !== 'number' ||
    !Number.isFinite(latitude) ||
    typeof longitude !== 'number' ||
    !Number.isFinite(longitude)
  ) {
    return null
  }

  const name =
    (shelter.name ?? '').replace(/,/g, ' ').replace(/\s+/g, ' ').trim() ||
    FALLBACK_NAME

  return `${KAKAO_MAP_DIRECTIONS_BASE}${encodeURIComponent(name)},${latitude},${longitude}`
}
