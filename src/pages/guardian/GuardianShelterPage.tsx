import { useState } from 'react'
import { Link } from 'react-router'
import { type GuardianChild, useMyChildren } from '@/entities/guardian/api'
import { useGuardianChildShelters } from '@/entities/shelter/api'
import { ShelterFinder } from '@/features/shelters/ui/ShelterFinder'
import { useDeviceLocation } from '@/features/shelters/use-device-location'
import { GuardianPageHeader } from '@/pages/guardian/GuardianPageHeader'
import { ProblemBox } from '@/pages/guardian/ProblemBox'
import { shelterMessages as m } from '@/pages/guardian/shelter-messages'
import { isApiError } from '@/shared/api/api-error'
import { paths } from '@/shared/lib/paths'
import { useOnlineStatus } from '@/shared/lib/use-online-status'

type ListedChild = GuardianChild & { id: number }

function PageTitle() {
  return (
    <h1 className="mt-3 font-display text-title-sm text-ink">{m.pageTitle}</h1>
  )
}

/** 연결된 아이가 둘 이상일 때만 보이는 아이 고르기. 고른 아이는 진한 분홍이다. */
function ChildPicker({
  listed,
  selectedId,
  onSelect,
}: {
  listed: readonly ListedChild[]
  selectedId: number
  onSelect: (id: number) => void
}) {
  if (listed.length < 2) return null
  return (
    <div
      role="group"
      aria-label={m.childPicker}
      className="flex flex-wrap gap-2"
    >
      {listed.map((child) => {
        const selected = child.id === selectedId
        return (
          <button
            key={child.id}
            type="button"
            aria-pressed={selected}
            onClick={() => onSelect(child.id)}
            className={[
              'min-h-11 cursor-pointer rounded-full px-4 text-body-sm font-bold text-ink transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink active:translate-y-px',
              selected ? 'bg-guardian' : 'bg-guardian-soft',
            ].join(' ')}
          >
            {child.name}
          </button>
        )
      })}
    </div>
  )
}

/** 고른 아이 한 명의 동네 대피소. 아이를 바꾸면 key 로 새로 그려 고른 대피소와 펼침을 처음으로 돌린다. */
function ChildShelters({
  child,
  location,
}: {
  child: ListedChild
  location: ReturnType<typeof useDeviceLocation>
}) {
  const shelters = useGuardianChildShelters(child.id)
  const name = child.name ?? ''
  const region = child.regionName ?? null

  return (
    <ShelterFinder
      query={shelters}
      location={location}
      tone="guardian"
      expandable
      emptyRetry={region !== null}
      copy={{
        locationIdle: m.locationIdle,
        locationReady: m.locationReady,
        locationDenied: m.locationDenied,
        locationUnavailable: m.locationUnavailable,
        // 지역이 없는 아이(지역이 생기기 전에 만든 아이)도 backend 는 빈 배열을 준다. 이유가 다르니 제목을 나눈다.
        emptyTitle: region ? m.emptyTitle : m.noRegionTitle(name),
        emptyBody: m.emptyBody,
      }}
    />
  )
}

/**
 * 보호자 대피소 탭(/guardian/shelter). 아이 대피소 탭(K-08)과 같은 지도, 가는 길, 카드 목록을 보호자 분홍으로 보여 준다.
 * 보호자에게는 지역이 없어 연결된 아이의 동네 대피소를 본다. 아이가 둘 이상이면 이름으로 고르고, 첫째가 기본이다.
 * 아이의 지금 위치는 모르므로 정렬과 길 안내는 보호자가 "내 위치로 찾기"를 눌렀을 때 보호자 기기 위치로 한다.
 */
export function GuardianShelterPage() {
  const children = useMyChildren()
  const online = useOnlineStatus()
  // 위치는 아이를 바꿔도 남게 화면이 들고 있는다.
  const location = useDeviceLocation()
  const [selectedId, setSelectedId] = useState<number | null>(null)

  const listed = (children.data ?? []).filter(
    (child): child is ListedChild => typeof child.id === 'number',
  )
  const selected =
    listed.find((child) => child.id === selectedId) ?? listed[0] ?? null

  let body
  if (children.isError || (children.isPending && children.isPaused)) {
    const offline =
      children.isPaused ||
      !online ||
      (isApiError(children.error) && children.error.kind === 'network')
    body = (
      <>
        <PageTitle />
        <ProblemBox
          message={offline ? m.childrenOffline : m.childrenError}
          retryLabel={m.childrenRetry}
          onRetry={() => void children.refetch()}
        />
      </>
    )
  } else if (children.isPending) {
    body = (
      <>
        <PageTitle />
        <p aria-busy className="text-body-sm text-ink-muted">
          {m.childrenLoading}
        </p>
      </>
    )
  } else if (!selected) {
    body = (
      <>
        <PageTitle />
        <section className="flex flex-col gap-3 rounded-card bg-guardian-soft p-4">
          <p className="font-display text-card-title text-ink">
            {m.noChildTitle}
          </p>
          <p className="text-body-sm text-ink-muted">{m.noChildBody}</p>
          {/* 아이 등록 폼은 가입 완료 화면(S-05)에 있다. 설정의 연결된 아이 카드와 같은 버튼이다. */}
          <Link
            to={paths.signupDone}
            className="flex h-11.5 items-center justify-center rounded-md bg-guardian font-display text-card-title text-ink shadow-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            {m.registerChild}
          </Link>
        </section>
      </>
    )
  } else {
    body = (
      <>
        <h1 className="mt-3 font-display text-title-sm text-ink">
          {m.heading(selected.name ?? '')}
        </h1>
        {selected.regionName ? (
          <p className="-mt-2 text-meta text-ink-muted">
            {selected.regionName}
          </p>
        ) : null}
        <ChildPicker
          listed={listed}
          selectedId={selected.id}
          onSelect={setSelectedId}
        />
        <ChildShelters key={selected.id} child={selected} location={location} />
      </>
    )
  }

  return (
    <main className="flex flex-col gap-3 pt-7.5 pb-4">
      <GuardianPageHeader
        childName={selected?.name}
        childPending={children.isPending && !children.isPaused}
      />
      {body}
    </main>
  )
}
