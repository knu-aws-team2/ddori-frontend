import type {
  GeoJSONSourceSpecification,
  LineLayerSpecification,
} from 'maplibre-gl'
import type { RouteLine } from '@/features/shelters/route-guide'
import { tokenColor } from '@/shared/lib/map-style'

export {
  OSM_ATTRIBUTION,
  OSM_TILE_URL,
  mapStyle,
  osmRasterStyle,
} from '@/shared/lib/map-style'

export const ROUTE_SOURCE_ID = 'shelter-route'
export const ROUTE_LAYER_IDS = {
  casing: 'shelter-route-casing',
  route: 'shelter-route-line',
  straight: 'shelter-route-straight',
} as const

const ROUTE_LINE_WIDTH = 5
const ROUTE_CASING_WIDTH = 9
const STRAIGHT_DASH = [1.5, 1.5]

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
