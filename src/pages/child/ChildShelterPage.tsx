import { useState } from 'react'
import { useChildMe } from '@/entities/child/api'
import { useChildShelters } from '@/entities/shelter/api'
import {
  formatShelterDetail,
  shelterPinPosition,
  sortSheltersByDistance,
} from '@/features/shelters/distance'
import {
  type DeviceLocationStatus,
  useDeviceLocation,
} from '@/features/shelters/use-device-location'
import { isApiError } from '@/shared/api/api-error'
import { Button } from '@/shared/ui/Button'
import { Header } from '@/shared/ui/Header'
import { Icon } from '@/shared/ui/Icon'
import { MapPlaceholder } from '@/shared/ui/MapPlaceholder'
import { ShelterCard } from '@/shared/ui/ShelterCard'

// 내 정보를 받기 전에는 다른 이름이 잠깐 보이지 않게 빈칸을 둔다. 빈 문자열이면 줄 높이가 사라져 nbsp 를 쓴다.
const BLANK = '\u00A0'
const INITIAL_VISIBLE_COUNT = 10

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
  onRetry,
}: {
  offline?: boolean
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
      <Button className="mt-5" onClick={onRetry}>
        다시 불러오기
      </Button>
    </section>
  )
}

function locationNotice(status: DeviceLocationStatus): string | null {
  if (status === 'denied') {
    return '위치 권한이 꺼져 있어요. 설정에서 켜면 가까운 순으로 볼 수 있어요.'
  }
  if (status === 'unavailable') {
    return '지금은 위치를 찾지 못했어요. 다시 눌러 보세요.'
  }
  return null
}

function locationButtonLabel(status: DeviceLocationStatus): string {
  if (status === 'locating') return '위치 찾는 중...'
  if (status === 'ready') return '가까운 순'
  return '내 위치로 찾기'
}

/**
 * K-08 대피소 탭(/child/shelter). Figma 52:481.
 * 우리 동네 지진 옥외대피소를 지도 자리와 카드 목록으로 보여 준다.
 * 위치 권한은 미리 묻지 않고, 아이가 버튼을 눌렀을 때만 기기 안에서 거리를 계산해 정렬한다.
 */
export function ChildShelterPage() {
  const { data: me } = useChildMe()
  const { data, isPending, isError, isPaused, error, refetch } =
    useChildShelters()
  const location = useDeviceLocation()
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [showAll, setShowAll] = useState(false)

  const name = me?.name ?? BLANK
  const badge =
    me?.level !== undefined && me?.levelTitle
      ? `LV.${me.level} ${me.levelTitle}`
      : BLANK

  const shelters = data ?? []
  const sorted = sortSheltersByDistance(shelters, location.coords)
  const selectedItem =
    sorted.find((item) => item.shelter.id === selectedId) ?? sorted[0] ?? null
  const selectedShelter = selectedItem?.shelter ?? null
  const visibleItems = showAll ? sorted : sorted.slice(0, INITIAL_VISIBLE_COUNT)
  const remainingCount = sorted.length - visibleItems.length
  const notice = locationNotice(location.status)
  const hasShelters = !isPending && !isError && sorted.length > 0

  return (
    <main className="flex flex-col gap-3 pt-7.5 pb-4">
      <Header role="child" name={name} badge={badge} />
      <h1 className="sr-only">대피소</h1>

      <div className="flex items-center justify-between gap-2 px-2 pt-3 pb-1">
        <h2 className="font-display text-section text-ink">가까운 대피소</h2>
        {hasShelters ? (
          <button
            type="button"
            onClick={location.requestLocation}
            disabled={location.status === 'locating'}
            className={[
              'inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-meta font-bold transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink active:translate-y-px disabled:cursor-wait disabled:opacity-60',
              location.status === 'ready'
                ? 'bg-primary text-ink'
                : 'bg-primary-soft text-ink',
            ].join(' ')}
          >
            <Icon name="pin" size={16} className="text-primary-strong" />
            {locationButtonLabel(location.status)}
          </button>
        ) : null}
      </div>

      {notice ? (
        <p
          role="status"
          className="rounded-md bg-accent-soft px-3.5 py-2.5 text-body-sm text-ink"
        >
          {notice}
        </p>
      ) : null}

      {isPending && isPaused ? (
        <ShelterLoadError offline onRetry={() => void refetch()} />
      ) : isPending ? (
        <>
          <p className="sr-only">대피소를 불러오고 있어요</p>
          <ShelterSkeleton />
        </>
      ) : isError ? (
        <ShelterLoadError
          offline={isApiError(error) && error.kind === 'network'}
          onRetry={() => void refetch()}
        />
      ) : sorted.length === 0 ? (
        <section className="mt-2 rounded-hero bg-surface-muted px-6 py-10 text-center">
          <p className="font-display text-section text-ink">
            우리 동네 대피소가 아직 없어요
          </p>
          <p className="mt-1 text-body-sm text-ink-muted">
            보호자와 함께 가까운 넓은 곳을 미리 알아 둬요.
          </p>
        </section>
      ) : (
        <>
          <section
            aria-label="대피소 지도"
            className="rounded-card bg-primary-subtle p-2"
          >
            <MapPlaceholder
              label={
                selectedShelter?.name
                  ? `${selectedShelter.name} 위치 지도`
                  : '가까운 대피소 위치 지도'
              }
              pin={shelterPinPosition(shelters, selectedShelter)}
            />
            {selectedShelter ? (
              <div className="px-2 pt-2.5 pb-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <p className="font-display text-card-title text-ink">
                    {selectedShelter.name}
                  </p>
                  {selectedShelter.type ? (
                    <span className="rounded-full bg-primary-soft px-2 py-0.5 text-caption font-bold text-ink">
                      {selectedShelter.type}
                    </span>
                  ) : null}
                </div>
                {selectedShelter.address ? (
                  <p className="mt-0.5 text-meta text-ink-muted">
                    {selectedShelter.address}
                  </p>
                ) : null}
              </div>
            ) : null}
          </section>

          <ul aria-label="대피소 목록" className="flex flex-col gap-3">
            {visibleItems.map(({ shelter, distanceMeters }) => {
              const isSelected = shelter.id === selectedShelter?.id
              return (
                <li key={shelter.id ?? shelter.name}>
                  <ShelterCard
                    name={shelter.name ?? '대피소'}
                    detail={formatShelterDetail(shelter, distanceMeters)}
                    onClick={() => setSelectedId(shelter.id ?? null)}
                    className={
                      isSelected ? 'ring-2 ring-primary-strong' : undefined
                    }
                  />
                </li>
              )
            })}
          </ul>

          {remainingCount > 0 ? (
            <Button
              color="white"
              size="S"
              onClick={() => setShowAll(true)}
              className="mt-1"
            >
              대피소 더 보기 ({remainingCount}곳)
            </Button>
          ) : null}
        </>
      )}
    </main>
  )
}
