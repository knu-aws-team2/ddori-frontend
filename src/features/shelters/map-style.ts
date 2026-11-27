import type {
  GeoJSONSourceSpecification,
  LineLayerSpecification,
  StyleSpecification,
} from 'maplibre-gl'
import type { RouteLine } from '@/features/shelters/route-guide'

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

export const ROUTE_SOURCE_ID = 'shelter-route'
export const ROUTE_LAYER_IDS = {
  casing: 'shelter-route-casing',
  route: 'shelter-route-line',
  straight: 'shelter-route-straight',
} as const

const ROUTE_LINE_WIDTH = 5
const ROUTE_CASING_WIDTH = 9
const STRAIGHT_DASH = [1.5, 1.5]

/** 디자인 토큰(CSS 변수) 값을 읽는다. 지도 스타일 객체에는 hex 를 쓰지 않고 토큰 값을 넣는다. */
function tokenColor(name: string): string | undefined {
  if (typeof document === 'undefined') return undefined
  const value = getComputedStyle(document.documentElement)
    .getPropertyValue(name)
    .trim()
  return value === '' ? undefined : value
}

function withColor(color: string | undefined) {
  return color ? { 'line-color': color } : {}
}

/** 가는 길 선 데이터. 선이 없으면 빈 묶음이라 아무것도 그리지 않는다. */
export function routeData(
  line: RouteLine | null,
): GeoJSONSourceSpecification['data'] {
  return {
    type: 'FeatureCollection',
    features: line
      ? [
          {
            type: 'Feature',
            properties: { kind: line.kind },
            geometry: { type: 'LineString', coordinates: line.coordinates },
          },
        ]
      : [],
  }
}

/**
 * 가는 길 선 레이어. TMAP 길은 흰 테두리를 두른 굵기 5 의 primary-strong 선,
 * 직선 대체는 같은 색 점선이다(실제 길이 아니라는 표시).
 */
export function routeLayers(): LineLayerSpecification[] {
  const lineColor = withColor(tokenColor('--color-primary-strong'))
  const casingColor = withColor(tokenColor('--color-surface'))
  const layout: LineLayerSpecification['layout'] = {
    'line-cap': 'round',
    'line-join': 'round',
  }
  return [
    {
      id: ROUTE_LAYER_IDS.casing,
      type: 'line',
      source: ROUTE_SOURCE_ID,
      filter: ['==', ['get', 'kind'], 'route'],
      layout,
      paint: { ...casingColor, 'line-width': ROUTE_CASING_WIDTH },
    },
    {
      id: ROUTE_LAYER_IDS.route,
      type: 'line',
      source: ROUTE_SOURCE_ID,
      filter: ['==', ['get', 'kind'], 'route'],
      layout,
      paint: { ...lineColor, 'line-width': ROUTE_LINE_WIDTH },
    },
    {
      id: ROUTE_LAYER_IDS.straight,
      type: 'line',
      source: ROUTE_SOURCE_ID,
      filter: ['==', ['get', 'kind'], 'straight'],
      layout: { 'line-cap': 'butt', 'line-join': 'round' },
      paint: {
        ...lineColor,
        'line-width': ROUTE_LINE_WIDTH,
        'line-dasharray': STRAIGHT_DASH,
      },
    },
  ]
}
