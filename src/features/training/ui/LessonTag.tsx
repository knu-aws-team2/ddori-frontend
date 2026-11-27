import type { Ref } from 'react'
import {
  getSectionMeta,
  type KnownSectionCode,
} from '@/features/training/section-meta'
import { Icon } from '@/shared/ui/Icon'

// Tailwind 가 찾을 수 있게 클래스 이름을 통째로 적는다. 모르는 섹션은 움직이지 않는다.
const iconMotion: Record<KnownSectionCode, string> = {
  EARTHQUAKE: 'animate-tag-earthquake',
  WATER: 'animate-tag-water',
  FIRE: 'animate-tag-fire',
  HEAT: 'animate-tag-heat',
}

type LessonTagProps = {
  sectionCode: string
  /** 재난 이름(지진, 비와 물 ...). 섹션 목록을 아직 못 받았으면 빼고 보여 준다 */
  group?: string
  step: number
  title: string
  /** 인트로가 레슨 이름을 이 자리로 옮겨 올 때 도착 위치로 쓴다 */
  titleRef?: Ref<HTMLSpanElement>
  /** 인트로의 레슨 이름이 내려앉는 동안 겹쳐 보이지 않게 잠깐 숨긴다 */
  hideTitle?: boolean
  /** 재난 아이콘을 한 번 움직인다. 인트로가 있으면 인트로가 걷힐 때 켠다 */
  playIcon: boolean
}

/**
 * 레슨 풀이 화면 진행 막대 아래의 레슨 이름표(TRAIN-02, #153).
 * 학습 탭에서 바로 시작해도 무슨 레슨인지 알 수 있게, 푸는 내내 붙어 있다. 이 화면의 h1 이다.
 */
export function LessonTag({
  sectionCode,
  group,
  step,
  title,
  titleRef,
  hideTitle = false,
  playIcon,
}: LessonTagProps) {
  const meta = getSectionMeta(sectionCode)
  const motion = Object.hasOwn(iconMotion, sectionCode)
    ? iconMotion[sectionCode as KnownSectionCode]
    : ''

  return (
    <div
      className={`flex min-h-14 items-center gap-2.5 rounded-input py-2 pr-4 pl-2 ${meta.tint}`}
    >
      <span
        className={`flex size-10 shrink-0 items-center justify-center rounded-full bg-surface ${meta.ink}`}
      >
        <Icon
          name={meta.icon}
          size={22}
          className={
            playIcon && motion ? `${motion} motion-reduce:animate-none` : ''
          }
        />
      </span>
      {/* 바탕이 색이라 회색 글자는 대비가 모자란다. 작은 글씨도 잉크색으로 두고 크기로 구분한다 */}
      <h1 className="min-w-0 text-ink">
        <span className="block text-meta leading-tight">
          {group ? `${group} ` : ''}
          {step}번째 레슨
        </span>{' '}
        <span
          ref={titleRef}
          className={`block font-display text-title-sm leading-snug ${
            hideTitle ? 'opacity-0' : ''
          }`}
        >
          {title}
        </span>
      </h1>
    </div>
  )
}
