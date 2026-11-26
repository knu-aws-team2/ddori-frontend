import { Icon } from '@/shared/ui/Icon'

/**
 * P-04 아이 위치 카드의 지도 자리(Figma placeholder/지도 52:462).
 * 지도 라이브러리가 아직 없어 그라디언트와 가운데 핀만 그린다. 나중에 지도를 끼울 자리다.
 * 위치 값은 받지 않는다(지도가 없어 쓸 곳이 없고, 위치를 DOM 속성이나 URL 에 남기지 않는다).
 * 위치 글은 카드가 따로 보여 주므로 읽기 프로그램에서는 숨긴다.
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
