import { Icon } from '@/shared/ui/Icon'

/**
 * P-04 아이 위치 카드의 지도 자리 그림(Figma placeholder/지도 52:462).
 * 실제 지도(HelpLocationMapView)를 불러오는 동안과 지도를 못 쓸 때(WebGL 없음, 오프라인, 타일 실패) 대신 보여 준다.
 * 위치 값은 받지 않으며, 위치 글은 카드가 따로 보여 주므로 읽기 프로그램에서는 숨긴다.
 */
export function MapPlaceholder() {
  return (
    <div
      aria-hidden
      data-map-placeholder
      className="relative flex h-37.5 w-full items-center justify-center overflow-hidden rounded-md bg-linear-to-br from-map-from to-map-to"
    >
      <span className="flex size-10 items-center justify-center rounded-full bg-danger shadow-raised">
        <Icon name="pin" size={22} className="text-surface" />
      </span>
    </div>
  )
}
