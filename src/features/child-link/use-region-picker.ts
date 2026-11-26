import { useMemo, useState } from 'react'
import { useRegions } from '@/entities/region/api'
import { toSidoOptions } from '@/features/child-link/regions'
import { isApiError } from '@/shared/api/api-error'
import { useOnlineStatus } from '@/shared/lib/use-online-status'

/** 지역 목록 상태. 화면은 상태마다 안내 문구(messages.regions*)와 다시 불러오기 버튼을 보여 준다. */
export type RegionListStatus =
  'loading' | 'ready' | 'empty' | 'error' | 'offline'

/**
 * 아이 등록의 시도, 시군구 고르기. GET /api/regions 를 부르고 고른 값을 들고 있는다.
 * 시도를 바꾸면 시군구를 비우고, 세종처럼 시군구가 시도 하나뿐이면 그것을 고른다(시군구 칸을 두지 않는다).
 */
export function useRegionPicker() {
  const regions = useRegions()
  const online = useOnlineStatus()
  const [sido, setSido] = useState('')
  const [regionName, setRegionName] = useState('')

  const sidoOptions = useMemo(
    () => toSidoOptions(regions.data ?? []),
    [regions.data],
  )
  const selectedSido = sidoOptions.find((option) => option.sido === sido)
  // 시군구가 시도 하나뿐이면 시군구 칸을 두지 않는다.
  const showRegionSelect = Boolean(selectedSido && !selectedSido.onlyRegion)

  function changeSido(next: string) {
    setSido(next)
    const option = sidoOptions.find((item) => item.sido === next)
    setRegionName(option?.onlyRegion ?? '')
  }

  const offline =
    !online ||
    regions.fetchStatus === 'paused' ||
    (isApiError(regions.error) && regions.error.kind === 'network')
  let status: RegionListStatus
  if (regions.data) status = sidoOptions.length > 0 ? 'ready' : 'empty'
  else if (offline) status = 'offline'
  else if (regions.isError) status = 'error'
  else status = 'loading'

  return {
    status,
    refetch: () => void regions.refetch(),
    sidoOptions,
    sido,
    changeSido,
    /** 고른 시도의 시군구 목록. 보낼 값 그대로다. 보여 줄 이름은 regionLabel 로 만든다. */
    regionOptions: selectedSido?.regions ?? [],
    showRegionSelect,
    regionName,
    setRegionName,
    /** 지역 오류(regionName)를 붙일 칸. 지금 보이는 마지막 칸이다. */
    regionErrorField: showRegionSelect
      ? ('regionName' as const)
      : ('sido' as const),
  }
}
