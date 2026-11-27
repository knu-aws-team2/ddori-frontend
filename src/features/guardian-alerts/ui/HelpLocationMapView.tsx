import { Component, lazy, Suspense, useState, type ReactNode } from 'react'
import type { ReplyLocation } from '@/entities/alert/api'
import { supportsWebGL2 } from '@/shared/lib/map-style'
import { retryableImport } from '@/shared/lib/retryable-import'

// maplibre-gl 과 그 CSS 는 긴급 위치가 있을 때만 따로 나눠 늦게 불러온다.
// 오프라인에서 한 번 못 받아도 다시 열면 다시 받는다(lazy 는 마운트마다 새로 만든다).
const loadHelpLocationMap = retryableImport(() =>
  import('@/features/guardian-alerts/ui/HelpLocationMap').then((m) => ({
    default: m.HelpLocationMap,
  })),
)

class MapErrorBoundary extends Component<
  { onError: () => void; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch() {
    // 지도 코드를 못 받았거나(오프라인) 그리다 오류가 나도 위치 요약과 좌표는 그대로 쓴다.
    this.props.onError()
  }

  render() {
    return this.state.failed ? null : this.props.children
  }
}

function validCoords(
  location: ReplyLocation,
): { latitude: number; longitude: number } | null {
  const { latitude, longitude } = location
  if (
    typeof latitude !== 'number' ||
    !Number.isFinite(latitude) ||
    latitude < -90 ||
    latitude > 90 ||
    typeof longitude !== 'number' ||
    !Number.isFinite(longitude) ||
    longitude < -180 ||
    longitude > 180
  ) {
    return null
  }
  return { latitude, longitude }
}

type HelpLocationMapViewProps = {
  childName: string
  location: ReplyLocation
  /** 지도를 불러오는 동안과 못 쓸 때 보여 줄 지도 자리 그림 */
  fallback: ReactNode
}

/**
 * 보호자 긴급 아이 위치 카드의 지도 자리.
 * 지도를 불러오는 동안과 못 쓸 때(WebGL 없음, 코드나 타일 실패)는 fallback 을 보여 준다.
 * 지도를 다 그리면 fallback 을 치우고 같은 자리, 같은 높이에 지도를 둔다.
 */
export function HelpLocationMapView({
  childName,
  location,
  fallback,
}: HelpLocationMapViewProps) {
  const [supported] = useState(supportsWebGL2)
  const [HelpLocationMap] = useState(() => lazy(loadHelpLocationMap))
  const [failed, setFailed] = useState(false)
  const [ready, setReady] = useState(false)

  const coords = validCoords(location)
  if (!supported || failed || !coords) return fallback

  return (
    <div className="relative">
      {ready ? null : fallback}
      <MapErrorBoundary onError={() => setFailed(true)}>
        <Suspense fallback={null}>
          <HelpLocationMap
            childName={childName}
            latitude={coords.latitude}
            longitude={coords.longitude}
            accuracyMeters={location.accuracyMeters ?? null}
            onReady={() => setReady(true)}
            onFail={() => setFailed(true)}
            hidden={!ready}
          />
        </Suspense>
      </MapErrorBoundary>
    </div>
  )
}
