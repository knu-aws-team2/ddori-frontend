import { Component, lazy, Suspense, useState, type ReactNode } from 'react'
import type { Shelter } from '@/entities/shelter/api'
import type { Coords } from '@/features/shelters/distance'
import type { RouteLine } from '@/features/shelters/route-guide'
import type { MapShelter } from '@/features/shelters/ui/ShelterMap'
import { retryableImport } from '@/shared/lib/retryable-import'

// maplibre-gl 과 그 CSS 는 대피소 탭에서만 쓰므로 따로 나눠 늦게 불러온다.
// 오프라인에서 한 번 못 받아도 탭을 다시 열면 다시 받는다(lazy 는 마운트마다 새로 만든다).
const loadShelterMap = retryableImport(() =>
  import('@/features/shelters/ui/ShelterMap').then((m) => ({
    default: m.ShelterMap,
  })),
)

/** maplibre-gl 은 WebGL2 로만 그린다. 없으면 지도 코드를 받지 않고 지도 자리 그림을 그대로 둔다. */
function supportsWebGL2(): boolean {
  if (typeof window === 'undefined' || !('WebGL2RenderingContext' in window)) {
    return false
  }
  try {
    return document.createElement('canvas').getContext('webgl2') !== null
  } catch {
    return false
  }
}

class MapErrorBoundary extends Component<
  { onError: () => void; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch() {
    // 지도 코드를 못 받았거나(오프라인) 그리다 오류가 나도 목록과 가는 길 보기는 그대로 쓴다.
    this.props.onError()
  }

  render() {
    return this.state.failed ? null : this.props.children
  }
}

function toMapShelters(shelters: readonly Shelter[]): MapShelter[] {
  const result: MapShelter[] = []
  for (const s of shelters) {
    if (
      typeof s.id === 'number' &&
      typeof s.latitude === 'number' &&
      Number.isFinite(s.latitude) &&
      typeof s.longitude === 'number' &&
      Number.isFinite(s.longitude)
    ) {
      result.push({
        id: s.id,
        name: s.name ?? '대피소',
        latitude: s.latitude,
        longitude: s.longitude,
      })
    }
  }
  return result
}

type ShelterMapViewProps = {
  shelters: readonly Shelter[]
  selectedId: number | null
  userCoords: Coords | null
  /** 내 위치에서 고른 대피소까지 그릴 선. 없으면 null */
  route: RouteLine | null
  onSelect: (id: number) => void
  /** 지도를 불러오는 동안과 못 쓸 때 보여 줄 지도 자리 그림 */
  fallback: ReactNode
}

/**
 * 대피소 지도 자리. 지도를 불러오는 동안과 못 쓸 때(WebGL 없음, 코드나 타일 실패)는 fallback 을 보여 준다.
 * 지도를 다 그리면 fallback 을 치우고 같은 자리, 같은 높이에 지도를 둔다.
 */
export function ShelterMapView({
  shelters,
  selectedId,
  userCoords,
  route,
  onSelect,
  fallback,
}: ShelterMapViewProps) {
  const [supported] = useState(supportsWebGL2)
  const [ShelterMap] = useState(() => lazy(loadShelterMap))
  const [failed, setFailed] = useState(false)
  const [ready, setReady] = useState(false)

  const mapShelters = toMapShelters(shelters)
  if (!supported || failed || mapShelters.length === 0) return fallback

  return (
    <div className="relative">
      {ready ? null : fallback}
      <MapErrorBoundary onError={() => setFailed(true)}>
        <Suspense fallback={null}>
          <ShelterMap
            shelters={mapShelters}
            selectedId={selectedId}
            userCoords={userCoords}
            route={route}
            onSelect={onSelect}
            onReady={() => setReady(true)}
            onFail={() => setFailed(true)}
            hidden={!ready}
          />
        </Suspense>
      </MapErrorBoundary>
    </div>
  )
}
