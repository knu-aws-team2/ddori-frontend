import type { StyleSpecification } from 'maplibre-gl'

/**
 * 오픈스트리트맵 래스터 타일. Amazon Location 키가 생기기 전까지 쓰는 기본 지도다.
 * OSM 타일 이용 정책에 따라 지도 오른쪽 아래에 출처(© OpenStreetMap contributors)를 꼭 보여 준다.
 *
 * 개인정보: 타일 주소에는 화면에 보이는 지도 범위의 타일 번호(z/x/y)만 들어간다.
 * 내 위치 좌표 자체는 타일 서버로 보내지 않는다. 다만 내 위치를 켜면 그 주변이 화면에 들어오므로
 * 타일 서버는 대략 어느 동네 지도를 봤는지 알 수 있다.
 */
export const OSM_TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
export const OSM_ATTRIBUTION =
  '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors'

export function osmRasterStyle(): StyleSpecification {
  return {
    version: 8,
    sources: {
      osm: {
        type: 'raster',
        tiles: [OSM_TILE_URL],
        tileSize: 256,
        maxzoom: 19,
        attribution: OSM_ATTRIBUTION,
      },
    },
    // 배경색 레이어를 두지 않는다. 타일이 오기 전에는 지도 상자의 토큰 배경(map-from, map-to)이 비친다.
    layers: [{ id: 'osm', type: 'raster', source: 'osm' }],
  }
}

/**
 * 지도 스타일을 고른다.
 * VITE_MAP_STYLE_URL 이 있으면 그 스타일 URL(나중에 Amazon Location 스타일 URL과 키)을 쓰고,
 * 없으면 오픈스트리트맵 래스터 스타일을 코드로 만든다.
 */
export function mapStyle(): string | StyleSpecification {
  const url: unknown = import.meta.env.VITE_MAP_STYLE_URL
  if (typeof url === 'string' && url.trim() !== '') return url.trim()
  return osmRasterStyle()
}
