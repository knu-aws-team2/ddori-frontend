import { useChildMe } from '@/entities/child/api'
import { useChildShelters } from '@/entities/shelter/api'
import {
  ShelterFinder,
  type ShelterFinderCopy,
} from '@/features/shelters/ui/ShelterFinder'
import { useDeviceLocation } from '@/features/shelters/use-device-location'
import { Header } from '@/shared/ui/Header'

// 내 정보를 받기 전에는 다른 이름이 잠깐 보이지 않게 빈칸을 둔다. 빈 문자열이면 줄 높이가 사라져 nbsp 를 쓴다.
const BLANK = ' '

const childCopy: ShelterFinderCopy = {
  locationIdle: '내 위치로 찾기를 누르면 가까운 곳부터 보여 줘요.',
  locationReady: null,
  locationDenied:
    '위치 권한이 꺼져 있어요. 설정에서 켜면 가까운 순으로 볼 수 있어요.',
  locationUnavailable: '지금은 위치를 찾지 못했어요. 다시 눌러 보세요.',
  emptyTitle: '우리 동네 대피소가 아직 없어요',
  emptyBody: '보호자와 함께 가까운 넓은 곳을 미리 알아 둬요.',
}

/**
 * K-08 대피소 탭(/child/shelter). Figma 52:481.
 * 우리 동네 지진 옥외대피소를 지도 자리와 카드 목록으로 보여 준다.
 * 위치 권한은 미리 묻지 않고, 아이가 버튼을 눌렀을 때만 기기 안에서 거리를 계산해 정렬한다.
 */
export function ChildShelterPage() {
  const { data: me } = useChildMe()
  const shelters = useChildShelters()
  const location = useDeviceLocation()

  return (
    <main className="flex flex-col gap-3 pt-7.5 pb-4">
      {/* 대피소 탭은 길 찾기에 집중하게 등급 배지를 빼고 이름만 둔다(#88). */}
      <Header role="child" name={me?.name ?? BLANK} />
      <h1 className="sr-only">대피소</h1>
      <ShelterFinder
        query={shelters}
        location={location}
        title="가까운 대피소"
        copy={childCopy}
      />
    </main>
  )
}
