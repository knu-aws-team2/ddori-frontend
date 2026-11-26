import { useChildShelters } from '@/entities/shelter/api'
import { alertMessages as m } from '@/features/child-alerts/messages'
import {
  formatShelterDetail,
  sortSheltersByDistance,
} from '@/features/shelters/distance'
import {
  type DeviceLocationStatus,
  useDeviceLocation,
} from '@/features/shelters/use-device-location'
import { isApiError } from '@/shared/api/api-error'
import { Button } from '@/shared/ui/Button'
import { Icon } from '@/shared/ui/Icon'
import { ShelterCard } from '@/shared/ui/ShelterCard'

const HEADING_ID = 'shelters-heading'
/** Figma K-04 는 가까운 대피소 카드를 3장 보여 준다. */
const VISIBLE_COUNT = 3

function locationLabel(status: DeviceLocationStatus): string {
  if (status === 'locating') return m.sheltersLocating
  if (status === 'ready') return m.sheltersNearest
  return m.sheltersLocate
}

function locationNotice(status: DeviceLocationStatus): string | null {
  if (status === 'denied') return m.sheltersLocationDenied
  if (status === 'unavailable') return m.sheltersLocationUnavailable
  return null
}

/**
 * K-04 "가까운 대피소"(Figma 50:229). 우리 동네 대피소 3곳을 Card/대피소로 보여 준다.
 * 서버는 이름 순으로 주므로 처음에는 그 순서대로 보여 주고, 카드 설명은 유형과 주소다.
 * 아이가 "내 위치로 찾기"를 누르면 그때 위치를 얻어 가까운 3곳과 거리, 도보 시간으로 바꾼다(K-08 과 같다).
 * 위치는 기기 안에서 거리 계산에만 쓰고 서버로 보내지 않는다.
 */
export function NearbyShelters() {
  const { data, isPending, isError, isPaused, error, refetch } =
    useChildShelters()
  const location = useDeviceLocation()

  const nearest = sortSheltersByDistance(data ?? [], location.coords).slice(
    0,
    VISIBLE_COUNT,
  )
  const hasShelters = !isPending && !isError && nearest.length > 0
  const notice = hasShelters ? locationNotice(location.status) : null
  const offline =
    (isPending && isPaused) ||
    (isError && isApiError(error) && error.kind === 'network')

  let body
  if (offline || isError) {
    body = (
      <div
        role="alert"
        className="flex flex-col items-center gap-3 rounded-card bg-surface-muted px-4 py-6 text-center"
      >
        <p className="text-body font-medium text-ink">
          {offline ? m.sheltersOffline : m.sheltersError}
        </p>
        <Button size="S" icon="retry" onClick={() => void refetch()}>
          {m.sheltersRetry}
        </Button>
      </div>
    )
  } else if (isPending) {
    body = (
      <>
        <p role="status" className="sr-only">
          {m.sheltersLoading}
        </p>
        <div aria-hidden className="flex flex-col gap-3">
          {Array.from({ length: VISIBLE_COUNT }, (_, i) => (
            <div
              key={i}
              className="h-18.5 animate-pulse rounded-card bg-surface-sunken"
            />
          ))}
        </div>
      </>
    )
  } else if (nearest.length === 0) {
    body = (
      <p className="rounded-card bg-primary-soft p-4 text-center text-body-sm text-ink-muted">
        {m.sheltersEmpty}
      </p>
    )
  } else {
    body = (
      <ul aria-labelledby={HEADING_ID} className="flex flex-col gap-3">
        {nearest.map(({ shelter, distanceMeters }) => (
          <li key={shelter.id ?? shelter.name}>
            <ShelterCard
              name={shelter.name ?? '대피소'}
              detail={formatShelterDetail(shelter, distanceMeters)}
            />
          </li>
        ))}
      </ul>
    )
  }

  return (
    <section aria-labelledby={HEADING_ID} className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2 px-2 pt-3 pb-1">
        <h2 id={HEADING_ID} className="font-display text-section text-ink">
          {m.sheltersHeading}
        </h2>
        {hasShelters ? (
          <button
            type="button"
            onClick={location.requestLocation}
            disabled={location.status === 'locating'}
            className={[
              'inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-meta font-bold text-ink transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink active:translate-y-px disabled:cursor-wait disabled:opacity-60',
              location.status === 'ready' ? 'bg-primary' : 'bg-primary-soft',
            ].join(' ')}
          >
            <Icon name="pin" size={16} className="text-primary-strong" />
            {locationLabel(location.status)}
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
      {body}
    </section>
  )
}
