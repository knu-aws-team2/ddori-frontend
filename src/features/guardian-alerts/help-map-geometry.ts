import type {
  FillLayerSpecification,
  GeoJSONSourceSpecification,
  LineLayerSpecification,
} from 'maplibre-gl'
import { tokenColor } from '@/shared/lib/map-style'

export const ACCURACY_SOURCE_ID = 'help-accuracy'
export const ACCURACY_LAYER_IDS = {
  fill: 'help-accuracy-fill',
  outline: 'help-accuracy-outline',
} as const

const EARTH_RADIUS_METERS = 6_371_000
const CIRCLE_STEPS = 48
const DEG_TO_RAD = Math.PI / 180
const RAD_TO_DEG = 180 / Math.PI

/** 오차 반경에 맞춰 아이 위치와 주변 거리가 함께 보이는 확대 단계를 고른다. */
export function accuracyZoom(accuracyMeters?: number | null): number {
  if (
    typeof accuracyMeters !== 'number' ||
    !Number.isFinite(accuracyMeters) ||
    accuracyMeters <= 50
  ) {
    return 16
  }
  if (accuracyMeters <= 150) return 15
  if (accuracyMeters <= 400) return 14
  if (accuracyMeters <= 1_000) return 13
  return 12
}

/**
 * 아이 위치 오차 반경(m)을 지도에 그릴 원(GeoJSON Polygon)으로 만든다.
 * 오차 값이 없거나 0 이하이면 빈 묶음을 돌려줘 원을 그리지 않는다.
 */
export function accuracyCircleData(
  latitude: number,
  longitude: number,
  accuracyMeters?: number | null,
): GeoJSONSourceSpecification['data'] {
  if (
    typeof accuracyMeters !== 'number' ||
    !Number.isFinite(accuracyMeters) ||
    accuracyMeters <= 0
  ) {
    return { type: 'FeatureCollection', features: [] }
  }

  const latDelta = (accuracyMeters / EARTH_RADIUS_METERS) * RAD_TO_DEG
  const cosLat = Math.max(Math.cos(latitude * DEG_TO_RAD), 1e-6)
  const lngDelta = latDelta / cosLat

  const ring: [number, number][] = []
  for (let i = 0; i < CIRCLE_STEPS; i += 1) {
    const angle = (i / CIRCLE_STEPS) * Math.PI * 2
    ring.push([
      longitude + lngDelta * Math.cos(angle),
      latitude + latDelta * Math.sin(angle),
    ])
  }

  ring.push(ring[0]!)

  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: {},
        geometry: {
          type: 'Polygon',
          coordinates: [ring],
        },
      },
    ],
  }
}

/** 오차 범위 원 레이어. 위험 빨강 토큰(--color-danger)으로 옅은 채움과 테두리를 그린다. */
export function accuracyLayers(): [
  FillLayerSpecification,
  LineLayerSpecification,
] {
  const danger = tokenColor('--color-danger')
  return [
    {
      id: ACCURACY_LAYER_IDS.fill,
      type: 'fill',
      source: ACCURACY_SOURCE_ID,
      paint: {
        ...(danger ? { 'fill-color': danger } : {}),
        'fill-opacity': 0.14,
      },
    },
    {
      id: ACCURACY_LAYER_IDS.outline,
      type: 'line',
      source: ACCURACY_SOURCE_ID,
      paint: {
        ...(danger ? { 'line-color': danger } : {}),
        'line-opacity': 0.45,
        'line-width': 1.5,
      },
    },
  ]
}
