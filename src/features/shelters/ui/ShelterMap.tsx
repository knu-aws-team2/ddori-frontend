import 'maplibre-gl/dist/maplibre-gl.css'
import {
  LngLatBounds,
  Map as MapLibreMap,
  Marker,
  setWorkerUrl,
  type GeoJSONSource,
  type LngLatLike,
} from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import { useEffect, useRef, useState } from 'react'
import type { Coords } from '@/features/shelters/distance'
import {
  mapStyle,
  ROUTE_SOURCE_ID,
  routeData,
  routeLayers,
} from '@/features/shelters/map-style'
import type { RouteLine } from '@/features/shelters/route-guide'

// maplibre-gl 은 자기 파일 옆에서 워커 파일을 찾는다. 번들하면 그 자리가 바뀌므로 Vite 가 내보낸 주소를 알려 준다.
setWorkerUrl(workerUrl)

export type MapShelter = {
  id: number
  name: string
  latitude: number
  longitude: number
}

export type ShelterMapProps = {
  shelters: readonly MapShelter[]
  selectedId: number | null
  /** 내 위치. 화면 안 지도에만 그리고 URL, 로그, 저장소에 남기지 않는다 */
  userCoords: Coords | null
  /** 내 위치에서 고른 대피소까지 그릴 선(TMAP 길이나 직선 대체). 내 위치가 없으면 null */
  route?: RouteLine | null
  onSelect: (id: number) => void
  /** 첫 화면을 다 그렸을 때 한 번 부른다 */
  onReady: () => void
  /** 지도를 쓸 수 없을 때(WebGL 없음, 첫 화면 전 타일이나 스타일 실패, WebGL 끊김) 부른다 */
  onFail: () => void
  hidden?: boolean
}

// 핀 끝이 위로 솟는 만큼 위쪽 여백을 더 둔다. 오른쪽 아래에는 출처 표시가 있다.
// 핀은 좌표 위로 솟아 있어(고른 핀은 약 51px) 위쪽 여백을 더 준다. 모자라면 핀 머리가 지도 밖으로 잘린다.
const FIT_PADDING = { top: 68, bottom: 28, left: 36, right: 36 }
const FIT_MAX_ZOOM = 16
const EASE_DURATION_MS = 600

// 핀은 45도 돌린 네모(아래쪽 모서리만 뾰족)다. 돌린 네모 가운데에서 끝까지는 한 변 / √2 이다.
const PIN_SIZE_PX = { normal: 28, selected: 36 }
const PIN_CLASS = {
  normal:
    'size-7 rotate-45 rounded-full rounded-br-none border-2 border-surface bg-primary-strong shadow-raised',
  selected:
    'size-9 rotate-45 rounded-full rounded-br-none border-3 border-surface bg-danger shadow-raised',
}

// 지도 라이브러리가 화면에 쓰는 글(영어 기본값)을 아이가 읽을 수 있는 말로 바꾼다.
const LOCALE = {
  'Map.Title': '지도, 화살표 키로 움직여요',
  'CooperativeGesturesHandler.WindowsHelpText':
    'Ctrl 키를 누르고 스크롤하면 지도가 커져요',
  'CooperativeGesturesHandler.MacHelpText':
    '⌘ 키를 누르고 스크롤하면 지도가 커져요',
  'CooperativeGesturesHandler.MobileHelpText': '두 손가락으로 지도를 움직여요',
}

type MarkerEntry = {
  marker: Marker
  button: HTMLButtonElement
  pin: HTMLElement
}

type SyncState = {
  shelterKey: string | null
  userKey: string | null
  routeKey: string | null
  selectedId: number | null
  markers: Map<number, MarkerEntry>
  userMarker: Marker | null
}

function emptySync(): SyncState {
  return {
    shelterKey: null,
    userKey: null,
    routeKey: null,
    selectedId: null,
    markers: new Map(),
    userMarker: null,
  }
}

function sheltersKey(shelters: readonly MapShelter[]): string {
  return shelters
    .map((s) => `${s.id}:${s.latitude},${s.longitude}:${s.name}`)
    .join('|')
}

function lngLat(point: { latitude: number; longitude: number }): LngLatLike {
  return [point.longitude, point.latitude]
}

function boundsOf(
  shelters: readonly MapShelter[],
  userCoords: Coords | null,
): LngLatBounds | null {
  const points = userCoords ? [...shelters, userCoords] : [...shelters]
  if (points.length === 0) return null
  const bounds = new LngLatBounds(lngLat(points[0]), lngLat(points[0]))
  for (const point of points) bounds.extend(lngLat(point))
  return bounds
}

function createShelterMarker(
  shelter: MapShelter,
  onClick: () => void,
): MarkerEntry {
  const button = document.createElement('button')
  button.type = 'button'
  button.setAttribute('aria-label', shelter.name)
  // 터치 영역은 56px 로 넉넉히 두고, 보이는 핀은 그 가운데에 그린다.
  button.className =
    'flex size-14 cursor-pointer items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink'
  const pin = document.createElement('span')
  pin.setAttribute('aria-hidden', 'true')
  button.append(pin)
  button.addEventListener('click', (event) => {
    event.stopPropagation()
    onClick()
  })

  const marker = new Marker({ element: button, anchor: 'center' })
  marker.setLngLat(lngLat(shelter))
  return { marker, button, pin }
}

function paintShelterMarker(entry: MarkerEntry, selected: boolean) {
  const size = selected ? PIN_SIZE_PX.selected : PIN_SIZE_PX.normal
  entry.pin.className = selected ? PIN_CLASS.selected : PIN_CLASS.normal
  entry.button.setAttribute('aria-pressed', String(selected))
  // 핀의 뾰족한 끝이 대피소 좌표에 오도록 끝까지의 거리만큼 위로 올린다.
  entry.marker.setOffset([0, -Math.round(size / Math.SQRT2)])
  entry.button.style.zIndex = selected ? '2' : '1'
}

function createUserMarker(coords: Coords): Marker {
  // 내 위치는 핀과 다른 모양(파란 점과 옅은 테두리)으로 그린다. 누를 수 있는 것이 아니라 그림이다.
  const dot = document.createElement('div')
  dot.setAttribute('role', 'img')
  dot.setAttribute('aria-label', '내 위치')
  dot.className =
    'flex size-7 items-center justify-center rounded-full bg-tab-active/25'
  const core = document.createElement('span')
  core.className = 'size-4 rounded-full border-2 border-surface bg-tab-active'
  dot.append(core)
  dot.style.zIndex = '0'
  return new Marker({ element: dot, anchor: 'center' }).setLngLat(
    lngLat(coords),
  )
}

/**
 * 대피소 탭의 실제 지도(MapLibre GL JS). 대피소 탭에서만 늦게 불러온다(ShelterMapView).
 * 지도는 보조 수단이다. 같은 정보(이름, 거리)와 고르기는 아래 카드 목록에도 있다.
 */
export function ShelterMap({
  shelters,
  selectedId,
  userCoords,
  route = null,
  onSelect,
  onReady,
  onFail,
  hidden = false,
}: ShelterMapProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [styleLoaded, setStyleLoaded] = useState(false)
  const mapRef = useRef<MapLibreMap | null>(null)
  const syncRef = useRef<SyncState>(emptySync())
  const callbacksRef = useRef({ onSelect, onReady, onFail })

  useEffect(() => {
    callbacksRef.current = { onSelect, onReady, onFail }
  })

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    let map: MapLibreMap
    try {
      map = new MapLibreMap({
        container,
        style: mapStyle(),
        attributionControl: { compact: false },
        maxZoom: 19,
        // 페이지를 한 손가락으로 내릴 때 지도가 스크롤을 가로채지 않게 한다.
        cooperativeGestures: true,
        dragRotate: false,
        pitchWithRotate: false,
        touchPitch: false,
        locale: LOCALE,
      })
    } catch {
      callbacksRef.current.onFail()
      return
    }
    map.touchZoomRotate.disableRotation()
    map.keyboard.disableRotation()

    // 선 레이어는 스타일을 다 받은 뒤에만 더할 수 있다.
    map.on('load', () => setStyleLoaded(true))

    let ready = false
    let tileLoaded = false
    let tileFailed = false
    map.on('data', (event) => {
      if (event.dataType === 'source' && 'tile' in event && event.tile) {
        tileLoaded = true
      }
    })
    map.on('idle', () => {
      if (ready) return
      // 타일을 한 장도 못 받았으면(타일 서버가 막힘) 빈 지도 대신 지도 자리 그림을 둔다.
      if (tileFailed && !tileLoaded) {
        callbacksRef.current.onFail()
        return
      }
      ready = true
      callbacksRef.current.onReady()
    })
    // 오류는 콘솔에 남기지 않는다. 타일 주소(z/x/y)로 보던 동네를 짐작할 수 있기 때문이다.
    // 타일 몇 장의 실패(예: 타일 서버 429)는 지도 전체를 버리지 않는다. 첫 화면 전 스타일이나 코드 오류만 실패로 본다.
    // 첫 화면을 그린 뒤 늦게 오는 오류는 지도가 다시 받아 오므로 그대로 둔다.
    map.on('error', (event) => {
      if (ready) return
      if ('tile' in event && event.tile) {
        tileFailed = true
        return
      }
      callbacksRef.current.onFail()
    })
    map.on('webglcontextlost', () => callbacksRef.current.onFail())

    mapRef.current = map
    const sync = syncRef.current
    return () => {
      for (const entry of sync.markers.values()) entry.marker.remove()
      sync.userMarker?.remove()
      syncRef.current = emptySync()
      mapRef.current = null
      map.remove()
    }
  }, [])

  // 대피소, 내 위치, 고른 대피소가 바뀌면 지도에 맞춘다. 같은 값이면 아무것도 하지 않는다.
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    const sync = syncRef.current
    const first = sync.shelterKey === null

    const shelterKey = sheltersKey(shelters)
    const sheltersChanged = shelterKey !== sync.shelterKey
    if (sheltersChanged) {
      for (const entry of sync.markers.values()) entry.marker.remove()
      sync.markers.clear()
      for (const shelter of shelters) {
        const entry = createShelterMarker(shelter, () =>
          callbacksRef.current.onSelect(shelter.id),
        )
        entry.marker.addTo(map)
        sync.markers.set(shelter.id, entry)
      }
      sync.shelterKey = shelterKey
    }

    const userKey = userCoords
      ? `${userCoords.latitude},${userCoords.longitude}`
      : ''
    const userChanged = userKey !== sync.userKey
    if (userChanged) {
      sync.userMarker?.remove()
      sync.userMarker = userCoords
        ? createUserMarker(userCoords).addTo(map)
        : null
      sync.userKey = userKey
    }

    for (const [id, entry] of sync.markers) {
      paintShelterMarker(entry, id === selectedId)
    }
    const selectedChanged = selectedId !== sync.selectedId
    sync.selectedId = selectedId

    if (first || sheltersChanged || userChanged) {
      // 대피소 5곳(과 내 위치)이 다 보이게 맞춘다.
      const bounds = boundsOf(shelters, userCoords)
      if (bounds) {
        map.fitBounds(bounds, {
          padding: FIT_PADDING,
          maxZoom: FIT_MAX_ZOOM,
          animate: !first,
        })
      }
      return
    }

    if (selectedChanged) {
      const selected = shelters.find((s) => s.id === selectedId)
      if (selected) {
        map.easeTo({ center: lngLat(selected), duration: EASE_DURATION_MS })
      }
    }
  }, [shelters, selectedId, userCoords])

  // 가는 길 선을 그린다. 같은 선이면 아무것도 하지 않는다.
  // TMAP 길이 오면 내 위치, 고른 대피소, 길이 다 보이게 맞춘다. 직선 대체는 위에서 맞춘 화면을 그대로 둔다.
  useEffect(() => {
    const map = mapRef.current
    if (!map || !styleLoaded) return
    const sync = syncRef.current
    const routeKey = route
      ? `${route.kind}:${route.coordinates.map((p) => p.join(',')).join(';')}`
      : ''
    if (routeKey === sync.routeKey) return
    sync.routeKey = routeKey

    const data = routeData(route)
    const source = map.getSource<GeoJSONSource>(ROUTE_SOURCE_ID)
    if (source) {
      source.setData(data)
    } else {
      map.addSource(ROUTE_SOURCE_ID, { type: 'geojson', data })
      for (const layer of routeLayers()) map.addLayer(layer)
    }

    if (route?.kind !== 'route' || route.coordinates.length === 0) return
    const bounds = new LngLatBounds(route.coordinates[0], route.coordinates[0])
    for (const point of route.coordinates) bounds.extend(point)
    if (userCoords) bounds.extend(lngLat(userCoords))
    const selected = shelters.find((s) => s.id === selectedId)
    if (selected) bounds.extend(lngLat(selected))
    map.fitBounds(bounds, { padding: FIT_PADDING, maxZoom: FIT_MAX_ZOOM })
  }, [styleLoaded, route, userCoords, shelters, selectedId])

  // 바깥 상자가 자리와 숨김을 맡는다. 안쪽 상자는 maplibre-gl CSS(.maplibregl-map)가 position 을 덮어쓰기 때문이다.
  return (
    <div
      role="region"
      aria-label="가까운 대피소 지도"
      aria-hidden={hidden || undefined}
      inert={hidden}
      className={
        hidden ? 'pointer-events-none absolute inset-0 opacity-0' : undefined
      }
    >
      <div
        ref={containerRef}
        data-shelter-map
        className="h-37.5 w-full overflow-hidden rounded-md bg-gradient-to-r from-map-from to-map-to"
      />
    </div>
  )
}
