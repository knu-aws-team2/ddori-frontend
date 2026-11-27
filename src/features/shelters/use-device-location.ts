import { useCallback, useRef, useState } from 'react'
import type { Coords } from '@/features/shelters/distance'

export type DeviceLocationStatus =
  'idle' | 'locating' | 'ready' | 'denied' | 'unavailable'

const LOCATION_TIMEOUT_MS = 10_000
const LOCATION_MAX_AGE_MS = 30_000
const PERMISSION_DENIED_CODE = 1

function isValidCoords(latitude: number, longitude: number): boolean {
  return (
    Number.isFinite(latitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    Number.isFinite(longitude) &&
    longitude >= -180 &&
    longitude <= 180
  )
}

/**
 * 대피소 거리 계산용 기기 위치 훅.
 * 위치 권한을 미리 묻지 않고, 아이가 버튼을 눌렀을 때만 한 번 위치를 얻는다.
 * 얻은 좌표는 화면 상태에만 두고 우리 backend 로 보내지 않으며, URL, 로그, 저장소에도 남기지 않는다.
 * 예외: 대피소 탭은 가는 길을 그리려고 이 좌표를 TMAP(SK) 보행자 경로 요청 본문에 담아 보낸다(#86, docs/AGENTS.md).
 */
export function useDeviceLocation() {
  const [coords, setCoords] = useState<Coords | null>(null)
  const [status, setStatus] = useState<DeviceLocationStatus>('idle')
  const requestIdRef = useRef(0)

  const requestLocation = useCallback(() => {
    const geolocation =
      typeof navigator === 'undefined' ? undefined : navigator.geolocation
    if (!geolocation) {
      setStatus('unavailable')
      return
    }

    const requestId = ++requestIdRef.current
    setStatus('locating')

    try {
      geolocation.getCurrentPosition(
        (position) => {
          if (requestIdRef.current !== requestId) return
          const { latitude, longitude } = position.coords
          if (!isValidCoords(latitude, longitude)) {
            setStatus('unavailable')
            return
          }
          setCoords({ latitude, longitude })
          setStatus('ready')
        },
        (error) => {
          if (requestIdRef.current !== requestId) return
          setStatus(
            error.code === PERMISSION_DENIED_CODE ? 'denied' : 'unavailable',
          )
        },
        {
          enableHighAccuracy: true,
          timeout: LOCATION_TIMEOUT_MS,
          maximumAge: LOCATION_MAX_AGE_MS,
        },
      )
    } catch {
      if (requestIdRef.current !== requestId) return
      setStatus('unavailable')
    }
  }, [])

  return { coords, status, requestLocation }
}
