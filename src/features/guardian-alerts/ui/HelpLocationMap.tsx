import 'maplibre-gl/dist/maplibre-gl.css'
import {
  Map as MapLibreMap,
  Marker,
  setWorkerUrl,
  type GeoJSONSource,
} from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import { useEffect, useRef, useState } from 'react'
import {
  ACCURACY_SOURCE_ID,
  accuracyCircleData,
  accuracyLayers,
  accuracyZoom,
} from '@/features/guardian-alerts/help-map-geometry'
import { MAP_LOCALE, mapStyle } from '@/shared/lib/map-style'

// maplibre-gl 은 자기 파일 옆에서 워커 파일을 찾는다. 번들하면 그 자리가 바뀌므로 Vite 가 내보낸 주소를 알려 준다.
setWorkerUrl(workerUrl)

export type HelpLocationMapProps = {
  childName: string
  latitude: number
  longitude: number
  accuracyMeters?: number | null
  /** 첫 화면을 다 그렸을 때 한 번 부른다 */
  onReady: () => void
  /** 지도를 쓸 수 없을 때(WebGL 없음, 첫 화면 전 타일이나 스타일 실패, WebGL 끊김) 부른다 */
  onFail: () => void
  hidden?: boolean
}

const EASE_DURATION_MS = 600
// 핀은 45도 돌린 네모(아래쪽 모서리만 뾰족)다. 돌린 네모 가운데에서 끝까지는 한 변 / √2 이다.
const PIN_SIZE_PX = 36

function createChildPin(childName: string): {
  marker: Marker
  element: HTMLDivElement
} {
  const wrapper = document.createElement('div')
  wrapper.setAttribute('role', 'img')
  wrapper.setAttribute('aria-label', `${childName} 위치 핀`)
  wrapper.className = 'flex items-center justify-center'

  const pin = document.createElement('span')
  pin.setAttribute('aria-hidden', 'true')
  pin.className =
    'flex size-9 rotate-45 items-center justify-center rounded-full rounded-br-none border-3 border-surface bg-danger shadow-raised'

  const dot = document.createElement('span')
  dot.className = 'size-2.5 rounded-full bg-surface'
  pin.append(dot)
  wrapper.append(pin)

  const marker = new Marker({ element: wrapper, anchor: 'center' })
  // 핀의 뾰족한 끝이 아이 위치 좌표에 오도록 끝까지의 거리만큼 위로 올린다.
  marker.setOffset([0, -Math.round(PIN_SIZE_PX / Math.SQRT2)])
  return { marker, element: wrapper }
}

/**
 * 보호자 긴급(P-04) 아이 위치 카드의 실제 지도(MapLibre GL JS).
 * 위치가 있는 긴급 상태에서만 늦게 불러온다(HelpLocationMapView).
 * 좌표는 지도 렌더링에만 쓰고 DOM 속성, URL, 로그, 저장소에 남기지 않는다.
 */
export function HelpLocationMap({
  childName,
  latitude,
  longitude,
  accuracyMeters = null,
  onReady,
  onFail,
  hidden = false,
}: HelpLocationMapProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [styleLoaded, setStyleLoaded] = useState(false)
  const mapRef = useRef<MapLibreMap | null>(null)
  const pinRef = useRef<{ marker: Marker; element: HTMLDivElement } | null>(
    null,
  )
  const locationKeyRef = useRef<string | null>(null)
  const initialViewRef = useRef({ latitude, longitude, accuracyMeters })
  const callbacksRef = useRef({ onReady, onFail })

  useEffect(() => {
    callbacksRef.current = { onReady, onFail }
  })

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const initial = initialViewRef.current
    let map: MapLibreMap
    try {
      map = new MapLibreMap({
        container,
        style: mapStyle(),
        center: [initial.longitude, initial.latitude],
        zoom: accuracyZoom(initial.accuracyMeters),
        attributionControl: { compact: false },
        maxZoom: 19,
        // 페이지를 한 손가락으로 내릴 때 지도가 스크롤을 가로채지 않게 한다.
        cooperativeGestures: true,
        dragRotate: false,
        pitchWithRotate: false,
        touchPitch: false,
        locale: MAP_LOCALE,
      })
    } catch {
      callbacksRef.current.onFail()
      return
    }
    map.touchZoomRotate.disableRotation()
    map.keyboard.disableRotation()

    map.on('load', () => setStyleLoaded(true))

    let ready = false
    let tileLoaded = false
    let tileRequested = false
    map.on('dataloading', (event) => {
      if (
        event.dataType === 'source' &&
        event.sourceId !== ACCURACY_SOURCE_ID &&
        'tile' in event &&
        event.tile
      ) {
        tileRequested = true
      }
    })
    map.on('data', (event) => {
      if (
        event.dataType === 'source' &&
        event.sourceId !== ACCURACY_SOURCE_ID &&
        'tile' in event &&
        event.tile
      ) {
        tileLoaded = true
      }
    })
    map.on('idle', () => {
      if (ready) return
      // 타일을 한 장도 못 받았으면(타일 서버가 막힘) 빈 지도 대신 지도 자리 그림을 둔다.
      if (tileRequested && !tileLoaded) {
        callbacksRef.current.onFail()
        return
      }
      ready = true
      callbacksRef.current.onReady()
    })
    // 오류는 콘솔에 남기지 않는다. 타일 주소(z/x/y)로 아이가 있는 동네를 짐작할 수 있기 때문이다.
    map.on('error', (event) => {
      if (ready) return
      if ('tile' in event && event.tile) {
        return
      }
      callbacksRef.current.onFail()
    })
    map.on('webglcontextlost', () => callbacksRef.current.onFail())

    mapRef.current = map
    return () => {
      pinRef.current?.marker.remove()
      pinRef.current = null
      locationKeyRef.current = null
      mapRef.current = null
      map.remove()
    }
  }, [])

  // 아이 위치 핀을 두고, SSE 등으로 좌표가 바뀌면 핀과 지도를 부드럽게 옮긴다.
  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    if (!pinRef.current) {
      pinRef.current = createChildPin(childName)
      pinRef.current.marker.setLngLat([longitude, latitude]).addTo(map)
    } else {
      pinRef.current.element.setAttribute('aria-label', `${childName} 위치 핀`)
      pinRef.current.marker.setLngLat([longitude, latitude])
    }

    const nextKey = `${latitude},${longitude},${accuracyMeters ?? ''}`
    const first = locationKeyRef.current === null
    if (nextKey === locationKeyRef.current) return
    locationKeyRef.current = nextKey

    if (!first) {
      map.easeTo({
        center: [longitude, latitude],
        zoom: accuracyZoom(accuracyMeters),
        duration: EASE_DURATION_MS,
      })
    }
  }, [childName, latitude, longitude, accuracyMeters])

  // 오차 반경 원을 그린다. 스타일을 다 받은 뒤에만 소스와 레이어를 더한다.
  useEffect(() => {
    const map = mapRef.current
    if (!map || !styleLoaded) return

    const data = accuracyCircleData(latitude, longitude, accuracyMeters)
    const source = map.getSource<GeoJSONSource>(ACCURACY_SOURCE_ID)
    if (source) {
      source.setData(data)
    } else {
      map.addSource(ACCURACY_SOURCE_ID, { type: 'geojson', data })
      for (const layer of accuracyLayers()) map.addLayer(layer)
    }
  }, [styleLoaded, latitude, longitude, accuracyMeters])

  // 바깥 상자가 자리와 숨김을 맡는다. 안쪽 상자는 maplibre-gl CSS(.maplibregl-map)가 position 을 덮어쓰기 때문이다.
  return (
    <div
      role="region"
      aria-label={`${childName} 위치 지도`}
      aria-hidden={hidden || undefined}
      inert={hidden}
      className={
        hidden ? 'pointer-events-none absolute inset-0 opacity-0' : undefined
      }
    >
      <div
        ref={containerRef}
        data-help-location-map
        className="h-37.5 w-full overflow-hidden rounded-md bg-linear-to-br from-map-from to-map-to"
      />
    </div>
  )
}
