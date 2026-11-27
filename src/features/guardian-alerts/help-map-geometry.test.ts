import { describe, expect, it } from 'vitest'
import {
  ACCURACY_LAYER_IDS,
  ACCURACY_SOURCE_ID,
  accuracyCircleData,
  accuracyLayers,
  accuracyZoom,
} from '@/features/guardian-alerts/help-map-geometry'

describe('help-map-geometry', () => {
  it('오차 반경에 따라 알맞은 확대 단계를 고른다', () => {
    expect(accuracyZoom(null)).toBe(16)
    expect(accuracyZoom(undefined)).toBe(16)
    expect(accuracyZoom(Number.NaN)).toBe(16)
    expect(accuracyZoom(25)).toBe(16)
    expect(accuracyZoom(50)).toBe(16)
    expect(accuracyZoom(120)).toBe(15)
    expect(accuracyZoom(300)).toBe(14)
    expect(accuracyZoom(800)).toBe(13)
    expect(accuracyZoom(2_500)).toBe(12)
  })

  it('오차 반경이 없거나 0 이하이면 빈 GeoJSON 묶음을 돌려준다', () => {
    expect(accuracyCircleData(35.8858, 128.5828, null)).toEqual({
      type: 'FeatureCollection',
      features: [],
    })
    expect(accuracyCircleData(35.8858, 128.5828, 0)).toEqual({
      type: 'FeatureCollection',
      features: [],
    })
    expect(accuracyCircleData(35.8858, 128.5828, -10)).toEqual({
      type: 'FeatureCollection',
      features: [],
    })
  })

  it('양수 오차 반경이면 아이 좌표를 감싸는 닫힌 원(Polygon)을 만든다', () => {
    const data = accuracyCircleData(35.8858, 128.5828, 100) as {
      type: 'FeatureCollection'
      features: Array<{
        geometry: { type: string; coordinates: [number, number][][] }
      }>
    }
    expect(data.features).toHaveLength(1)
    expect(data.features[0]?.geometry.type).toBe('Polygon')
    const ring = data.features[0]!.geometry.coordinates[0]!
    expect(ring.length).toBeGreaterThanOrEqual(32)
    // 닫힌 다각형: 첫 점과 끝 점이 같다.
    expect(ring[0]![0]).toBeCloseTo(ring.at(-1)![0], 10)
    expect(ring[0]![1]).toBeCloseTo(ring.at(-1)![1], 10)
    // 동쪽 점(angle=0)은 중심보다 경도가 크고 위도는 같다.
    expect(ring[0]![0]).toBeGreaterThan(128.5828)
    expect(ring[0]![1]).toBeCloseTo(35.8858, 10)
  })

  it('오차 원 레이어는 CSS 위험 토큰(--color-danger) 색을 읽어 채움과 테두리를 만든다', () => {
    document.documentElement.style.setProperty(
      '--color-danger',
      'rgb(255, 90, 106)',
    )
    const [fill, outline] = accuracyLayers()
    expect(fill).toMatchObject({
      id: ACCURACY_LAYER_IDS.fill,
      type: 'fill',
      source: ACCURACY_SOURCE_ID,
      paint: { 'fill-color': 'rgb(255, 90, 106)' },
    })
    expect(outline).toMatchObject({
      id: ACCURACY_LAYER_IDS.outline,
      type: 'line',
      source: ACCURACY_SOURCE_ID,
      paint: { 'line-color': 'rgb(255, 90, 106)' },
    })
    document.documentElement.style.removeProperty('--color-danger')
  })
})
