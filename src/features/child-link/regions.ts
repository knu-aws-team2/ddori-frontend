import type { RegionGroup } from '@/entities/region/api'

export type SidoOption = {
  sido: string
  /** 보낼 값. GET /api/regions 의 문자열 그대로다. */
  regions: string[]
  /** 시군구가 하나이고 시도와 같으면(세종) 시군구를 고르지 않는다. 그때 자동으로 고를 값. */
  onlyRegion: string | null
}

/** 응답에서 시도 이름과 시군구 목록이 있는 항목만 남긴다. */
export function toSidoOptions(groups: readonly RegionGroup[]): SidoOption[] {
  const options: SidoOption[] = []
  for (const group of groups) {
    if (!group.sido || !Array.isArray(group.regions)) continue
    const regions = group.regions.filter(
      (region): region is string => typeof region === 'string' && region !== '',
    )
    if (regions.length === 0) continue
    const onlyRegion =
      regions.length === 1 && regions[0] === group.sido ? regions[0] : null
    options.push({ sido: group.sido, regions, onlyRegion })
  }
  return options
}

/** 시군구 이름에서 시도 이름을 떼어 보여 준다. 보내는 값은 바꾸지 않는다. */
export function regionLabel(sido: string, region: string): string {
  const prefix = `${sido} `
  return region.startsWith(prefix) ? region.slice(prefix.length) : region
}
