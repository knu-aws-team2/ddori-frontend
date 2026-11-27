import type { UseQueryResult } from '@tanstack/react-query'
import { type ReactNode, useId, useState } from 'react'
import type { Shelter } from '@/entities/shelter/api'
import { kakaoDirectionsUrl } from '@/features/shelters/directions'
import {
  formatShelterDetail,
  formatShelterPlace,
  shelterPinPosition,
  sortSheltersByDistance,
} from '@/features/shelters/distance'
import {
  formatRouteDetail,
  formatRouteGuide,
  formatStraightGuide,
  type RouteGuide,
  useShelterRoute,
} from '@/features/shelters/route-guide'
import { ShelterMapView } from '@/features/shelters/ui/ShelterMapView'
import type {
  DeviceLocationStatus,
  useDeviceLocation,
} from '@/features/shelters/use-device-location'
import { tmapAppKey } from '@/features/shelters/walking-route'
import { isApiError } from '@/shared/api/api-error'
import { Button } from '@/shared/ui/Button'
import { Icon } from '@/shared/ui/Icon'
import { MapPlaceholder } from '@/shared/ui/MapPlaceholder'
import { ShelterCard } from '@/shared/ui/ShelterCard'

// 빨리 고를 수 있게 가까운 순으로 이만큼만 먼저 보여 준다. 위치가 없으면 이름 순서로 앞에서부터 보여 준다.
const MAX_VISIBLE_COUNT = 5

export type ShelterFinderTone = 'child' | 'guardian'

/** 화면마다 다른 안내 문구. 아이 화면은 아이 말투, 보호자 화면은 보호자 말투로 넘긴다. */
export type ShelterFinderCopy = {
  /** 위치를 찾기 전. 대피소가 있을 때만 보인다 */
  locationIdle: string
  /** 위치를 찾은 뒤. null 이면 안내를 두지 않는다 */
  locationReady: string | null
  locationDenied: string
  locationUnavailable: string
  emptyTitle: string
  emptyBody: string
}

const toneClass: Record<
  ShelterFinderTone,
  {
    headingRow: string
    heading: string
    locationIdle: string
    locationReady: string
    locationIcon: string
    mapFrame: string
    more: string
    button: 'green' | 'pink'
  }
> = {
  child: {
    headingRow: 'px-2 pt-3 pb-1',
    heading: 'font-display text-section text-ink',
    locationIdle: 'bg-primary-soft',
    locationReady: 'bg-primary',
    locationIcon: 'text-primary-strong',
    mapFrame: 'bg-primary-subtle',
    more: 'bg-primary-soft',
    button: 'green',
  },
  // 보호자 화면(P-05 기록, P-06 설정)처럼 제목은 여백 없이 두고, 카드와 틀은 연분홍이다.
  guardian: {
    headingRow: 'mt-3',
    heading: 'font-display text-title-sm text-ink',
    locationIdle: 'bg-guardian-soft',
    locationReady: 'bg-guardian',
    locationIcon: 'text-guardian-strong',
    mapFrame: 'bg-guardian-soft',
    more: 'bg-guardian-soft',
    button: 'pink',
  },
}

function ShelterSkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-3">
      <div className="h-41.5 animate-pulse rounded-card bg-surface-sunken" />
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="h-18.5 animate-pulse rounded-card bg-surface-sunken"
        />
      ))}
    </div>
  )
}

function ShelterLoadError({
  offline = false,
  color,
  onRetry,
}: {
  offline?: boolean
  color: 'green' | 'pink'
  onRetry: () => void
}) {
  return (
    <section className="mt-2 flex flex-col items-center rounded-hero bg-surface-muted px-6 py-8 text-center">
      <Icon name="warning" size={32} className="text-ink-muted" />
      <p className="mt-3 font-display text-section text-ink">
        {offline ? '인터넷이 끊겼어요' : '대피소를 불러오지 못했어요'}
      </p>
      <p className="mt-1 text-body-sm text-ink-muted">
        인터넷을 확인하고 다시 눌러 주세요.
      </p>
      <Button className="mt-5" color={color} onClick={onRetry}>
        다시 불러오기
      </Button>
    </section>
  )
}

function locationNotice(
  status: DeviceLocationStatus,
  hasShelters: boolean,
  copy: ShelterFinderCopy,
): string | null {
  // 위치를 찾기 전에는 이름 순서 앞 5곳이라 가까운 곳이 아닐 수 있다. 버튼을 누르게 알려 준다.
  if (status === 'idle') return hasShelters ? copy.locationIdle : null
  if (status === 'ready') return hasShelters ? copy.locationReady : null
  if (status === 'denied') return copy.locationDenied
  if (status === 'unavailable') return copy.locationUnavailable
  return null
}

function locationButtonLabel(status: DeviceLocationStatus): string {
  if (status === 'locating') return '위치 찾는 중...'
  if (status === 'ready') return '가까운 순'
  return '내 위치로 찾기'
}

function RouteGuidePanel({
  guide,
  locationStatus,
}: {
  guide: RouteGuide
  locationStatus: DeviceLocationStatus
}) {
  if (guide.kind === 'none') return null
  const box = 'rounded-md bg-surface-muted px-4 py-3 text-center'
  if (guide.kind === 'need-location') {
    // 권한이 꺼져 있으면 버튼을 다시 눌러도 바로 실패한다. 그때 쓸 수 있는 길(아래 카카오맵 링크)을 알려 준다.
    return (
      <p className={`${box} text-body-sm text-ink-muted`}>
        {locationStatus === 'denied'
          ? '위치를 켜지 않아서 길을 그리지 못해요. 카카오맵에서 길을 볼 수 있어요'
          : '내 위치로 찾기를 누르면 가는 길을 보여 줘요'}
      </p>
    )
  }
  if (guide.kind === 'loading') {
    return (
      <p role="status" className={`${box} text-body-sm text-ink-muted`}>
        길을 찾고 있어요
      </p>
    )
  }
  if (guide.kind === 'route') {
    return (
      <p className={`${box} font-display text-section text-ink`}>
        {formatRouteGuide(guide.route)}
      </p>
    )
  }
  return (
    <div className={`${box} flex flex-col gap-0.5`}>
      <p className="font-display text-title-sm text-ink">
        {formatStraightGuide(guide.meters, guide.direction)}
      </p>
      <p className="text-meta text-ink-muted">실제 길은 다를 수 있어요</p>
    </div>
  )
}

type ShelterFinderProps = {
  /** 대피소 목록 조회. 아이 화면은 아이용, 보호자 화면은 고른 아이의 보호자용 조회를 넘긴다 */
  query: UseQueryResult<Shelter[]>
  /** 기기 위치. 화면이 들고 있어야 보호자가 아이를 바꿔도 찾은 위치가 남는다 */
  location: ReturnType<typeof useDeviceLocation>
  title: string
  /** 제목 수준. 아이 화면은 숨긴 h1 아래 h2, 보호자 화면은 보이는 h1 이다 */
  headingLevel?: 'h1' | 'h2'
  /** 제목 줄 아래에 둘 것. 예: 보호자 화면의 지역 이름과 아이 고르기 */
  subheader?: ReactNode
  tone?: ShelterFinderTone
  copy: ShelterFinderCopy
  /** 켜면 처음 5곳 아래에 나머지를 펼치는 더 보기 버튼을 둔다 */
  expandable?: boolean
  /** 빈 목록에서 다시 찾기 버튼을 둘지. 다시 찾아도 같은 경우(지역 없는 아이)는 끈다. 기본은 켬 */
  emptyRetry?: boolean
}

/**
 * 대피소 지도, 가는 길 안내, 카드 목록(K-08). 아이 대피소 탭과 보호자 대피소 탭이 같이 쓴다.
 * 위치 권한은 미리 묻지 않고, 사용자가 버튼을 눌렀을 때만 기기 안에서 거리를 계산해 정렬한다.
 */
export function ShelterFinder({
  query,
  location,
  title,
  headingLevel = 'h2',
  subheader,
  tone = 'child',
  copy,
  expandable = false,
  emptyRetry = true,
}: ShelterFinderProps) {
  const { data, isPending, isError, isPaused, isFetching, error, refetch } =
    query
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [expanded, setExpanded] = useState(false)
  const listId = useId()
  const colors = toneClass[tone]
  const Heading = headingLevel

  const shelters = data ?? []
  const sorted = sortSheltersByDistance(shelters, location.coords)
  const hiddenCount = Math.max(sorted.length - MAX_VISIBLE_COUNT, 0)
  const visibleItems =
    expandable && expanded ? sorted : sorted.slice(0, MAX_VISIBLE_COUNT)
  // 고른 대피소가 정렬 뒤 보이는 목록 밖으로 밀리면 가장 가까운 곳으로 돌아간다.
  const selectedItem =
    visibleItems.find((item) => item.shelter.id === selectedId) ??
    visibleItems[0] ??
    null
  const selectedShelter = selectedItem?.shelter ?? null
  const directionsUrl = selectedShelter
    ? kakaoDirectionsUrl(selectedShelter)
    : null
  const hasShelters = !isPending && !isError && sorted.length > 0
  const notice = locationNotice(location.status, hasShelters, copy)
  // 경로 요청에는 기기의 현재 위치가 TMAP(SK) 서버로 간다. "내 위치로 찾기"를 눌러 위치를 얻은 뒤에만 부른다.
  const route = useShelterRoute({
    userCoords: location.coords,
    shelter: selectedShelter,
    appKey: tmapAppKey(),
  })

  return (
    <>
      <div
        className={`flex items-center justify-between gap-2 ${colors.headingRow}`}
      >
        <Heading className={`min-w-0 ${colors.heading}`}>{title}</Heading>
        {hasShelters ? (
          <button
            type="button"
            onClick={() => {
              // 위치로 다시 정렬하면 전에 고른 곳 대신 가장 가까운 곳을 보여 준다.
              setSelectedId(null)
              location.requestLocation()
            }}
            disabled={location.status === 'locating'}
            className={[
              'inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-meta font-bold text-ink transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink active:translate-y-px disabled:cursor-wait disabled:opacity-60',
              location.status === 'ready'
                ? colors.locationReady
                : colors.locationIdle,
            ].join(' ')}
          >
            <Icon name="pin" size={16} className={colors.locationIcon} />
            {locationButtonLabel(location.status)}
          </button>
        ) : null}
      </div>

      {subheader}

      {notice ? (
        <p
          role="status"
          className="rounded-md bg-accent-soft px-3.5 py-2.5 text-body-sm text-ink"
        >
          {notice}
        </p>
      ) : null}

      {isPending && isPaused ? (
        <ShelterLoadError
          offline
          color={colors.button}
          onRetry={() => void refetch()}
        />
      ) : isPending ? (
        <>
          <p className="sr-only">대피소를 불러오고 있어요</p>
          <ShelterSkeleton />
        </>
      ) : isError ? (
        <ShelterLoadError
          offline={isApiError(error) && error.kind === 'network'}
          color={colors.button}
          onRetry={() => void refetch()}
        />
      ) : sorted.length === 0 && isPaused ? (
        // 빈 목록을 다시 찾으려는데 인터넷이 끊겨 조회가 멈춘 경우
        <ShelterLoadError
          offline
          color={colors.button}
          onRetry={() => void refetch()}
        />
      ) : sorted.length === 0 ? (
        <section className="mt-2 rounded-hero bg-surface-muted px-6 py-10 text-center">
          <p className="font-display text-section text-ink">
            {copy.emptyTitle}
          </p>
          <p className="mt-1 text-body-sm text-ink-muted">{copy.emptyBody}</p>
          {emptyRetry ? (
            <Button
              className="mt-5"
              color={colors.button}
              icon="retry"
              onClick={() => void refetch()}
              disabled={isFetching}
            >
              다시 찾기
            </Button>
          ) : null}
          {emptyRetry && isFetching ? (
            <p role="status" className="mt-2 text-body-sm text-ink-muted">
              다시 찾고 있어요
            </p>
          ) : null}
        </section>
      ) : (
        <>
          <section
            aria-label="대피소 지도"
            className={`rounded-card p-2 ${colors.mapFrame}`}
          >
            {/* 실제 지도(MapLibre)는 늦게 불러온다(#86). 불러오는 동안과 못 쓸 때는 지도 자리 그림을 그대로 둔다.
                지도는 보조 수단이라 같은 정보와 고르기가 아래 목록에 있다. 가는 길 선은 내 위치를 찾은 뒤에만 그린다.
                내 위치는 이 화면 지도에만 그리고 URL, 로그, 저장소에 남기지 않는다. */}
            <ShelterMapView
              shelters={visibleItems.map((item) => item.shelter)}
              selectedId={selectedShelter?.id ?? null}
              userCoords={location.coords}
              route={route.line}
              onSelect={setSelectedId}
              fallback={
                <MapPlaceholder
                  label={
                    selectedShelter?.name
                      ? `${selectedShelter.name} 위치 지도`
                      : '가까운 대피소 위치 지도'
                  }
                  pin={shelterPinPosition(
                    visibleItems.map((item) => item.shelter),
                    selectedShelter,
                  )}
                />
              }
            />
          </section>

          {/* 가는 길 안내(#86). 내 위치를 찾은 뒤에만 TMAP 보행자 경로를 부르고, 키가 없거나 실패하면 직선으로 어림한다.
              카카오맵 링크에는 대피소 이름과 좌표만 넣고 현재 위치는 넣지 않는다. 출발지는 지도 앱이 정한다. */}
          <RouteGuidePanel
            guide={route.guide}
            locationStatus={location.status}
          />
          {directionsUrl && selectedShelter ? (
            <a
              href={directionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${selectedShelter.name ?? '대피소'}까지 가는 길, 카카오맵에서 자세히 보기 (새 창)`}
              className="inline-flex min-h-11 cursor-pointer items-center gap-1 self-center rounded-md px-3 text-meta font-bold text-ink-muted underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            >
              카카오맵에서 자세히 보기
            </a>
          ) : null}

          <ul
            id={listId}
            aria-label="대피소 목록"
            className="flex flex-col gap-3"
          >
            {visibleItems.map(({ shelter, distanceMeters }) => {
              const isSelected = shelter.id === selectedShelter?.id
              // 고른 대피소는 길을 받았으면 안내 글과 같은 실제 걷는 거리와 시간을 보여 준다. 나머지는 직선 어림이다.
              const detail =
                isSelected && route.guide.kind === 'route'
                  ? formatRouteDetail(route.guide.route)
                  : formatShelterDetail(shelter, distanceMeters)
              return (
                <li key={shelter.id ?? shelter.name}>
                  <ShelterCard
                    name={shelter.name ?? '대피소'}
                    detail={detail}
                    // 위치를 찾았으면 걸리는 시간을 크게, 아니면 주소를 한 줄로 줄여 보여 준다.
                    detailVariant={
                      distanceMeters !== null ? 'distance' : 'address'
                    }
                    // 거리를 보여 줄 때도 어떤 곳인지 알 수 있게 종류와 주소를 한 줄로 남긴다.
                    subDetail={
                      distanceMeters !== null
                        ? formatShelterPlace(shelter)
                        : undefined
                    }
                    onClick={() => setSelectedId(shelter.id ?? null)}
                    selected={isSelected}
                    tone={tone}
                  />
                </li>
              )
            })}
          </ul>

          {expandable && hiddenCount > 0 ? (
            <button
              type="button"
              aria-expanded={expanded}
              aria-controls={listId}
              onClick={() => setExpanded((value) => !value)}
              className={`min-h-11 w-full cursor-pointer rounded-md text-body-sm font-bold text-ink transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink active:translate-y-px ${colors.more}`}
            >
              {expanded ? '접기' : `${hiddenCount}곳 더 보기`}
            </button>
          ) : null}
        </>
      )}
    </>
  )
}
