// MSW 가 돌려주는 지역 목록 일부. 모양은 GET /api/regions 와 같다.
// 세종은 시군구가 없어 regions 가 시도 이름 하나뿐이다.
export const mockRegions = [
  { sido: '서울특별시', regions: ['서울특별시 종로구', '서울특별시 강남구'] },
  {
    sido: '대구광역시',
    regions: ['대구광역시 중구', '대구광역시 북구', '대구광역시 수성구'],
  },
  { sido: '세종특별자치시', regions: ['세종특별자치시'] },
]

export function isMockRegion(regionName: string): boolean {
  return mockRegions.some((group) => group.regions.includes(regionName))
}
