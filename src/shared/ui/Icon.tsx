import type { CSSProperties } from 'react'
import arrowRight from '@/shared/assets/icons/arrow-right.svg'
import back from '@/shared/assets/icons/back.svg'
import badge from '@/shared/assets/icons/badge.svg'
import bell from '@/shared/assets/icons/bell.svg'
import bulb from '@/shared/assets/icons/bulb.svg'
import chat from '@/shared/assets/icons/chat.svg'
import check from '@/shared/assets/icons/check.svg'
import clock from '@/shared/assets/icons/clock.svg'
import close from '@/shared/assets/icons/close.svg'
import copy from '@/shared/assets/icons/copy.svg'
import earthquake from '@/shared/assets/icons/earthquake.svg'
import edit from '@/shared/assets/icons/edit.svg'
import family from '@/shared/assets/icons/family.svg'
import fire from '@/shared/assets/icons/fire.svg'
import heavyRain from '@/shared/assets/icons/heavy-rain.svg'
import help from '@/shared/assets/icons/help.svg'
import history from '@/shared/assets/icons/history.svg'
import home from '@/shared/assets/icons/home.svg'
import info from '@/shared/assets/icons/info.svg'
import learn from '@/shared/assets/icons/learn.svg'
import lock from '@/shared/assets/icons/lock.svg'
import message from '@/shared/assets/icons/message.svg'
import phone from '@/shared/assets/icons/phone.svg'
import phonePreview from '@/shared/assets/icons/phone-preview.svg'
import pin from '@/shared/assets/icons/pin.svg'
import refresh from '@/shared/assets/icons/refresh.svg'
import retry from '@/shared/assets/icons/retry.svg'
import send from '@/shared/assets/icons/send.svg'
import settings from '@/shared/assets/icons/settings.svg'
import smile from '@/shared/assets/icons/smile.svg'
import sparkle from '@/shared/assets/icons/sparkle.svg'
import speaker from '@/shared/assets/icons/speaker.svg'
import status from '@/shared/assets/icons/status.svg'
import sun from '@/shared/assets/icons/sun.svg'
import training from '@/shared/assets/icons/training.svg'
import trash from '@/shared/assets/icons/trash.svg'
import warning from '@/shared/assets/icons/warning.svg'

// Figma components(12:1655)의 icon/* 27개. 키는 파일 이름과 같다.
// chat, sun, retry 는 Figma에 없어 같은 선 굵기(2px)로 새로 그렸다(학습 탭). copy 도 같은 굵기로 그렸다(가입 완료 연결 코드).
// edit, info, phone-preview, refresh, sparkle, trash 는 관리자UI(PC 웹) A-03, A-04 시안의 아이콘이다.
const icons = {
  'arrow-right': arrowRight,
  back,
  badge,
  bell,
  bulb,
  chat,
  check,
  clock,
  close,
  copy,
  earthquake,
  edit,
  family,
  fire,
  'heavy-rain': heavyRain,
  help,
  history,
  home,
  info,
  learn,
  lock,
  message,
  phone,
  'phone-preview': phonePreview,
  pin,
  refresh,
  retry,
  send,
  settings,
  smile,
  sparkle,
  speaker,
  status,
  sun,
  training,
  trash,
  warning,
} as const

export type IconName = keyof typeof icons

type IconProps = {
  name: IconName
  /** 한 변 길이(px). Figma 기본은 24 */
  size?: number
  /** 색은 글자색을 따른다. `text-danger` 처럼 토큰 클래스를 넘긴다 */
  className?: string
  /** 넘기면 스크린 리더가 읽는 이미지가 되고, 없으면 장식으로 숨긴다 */
  label?: string
}

/**
 * SVG를 mask로 써서 currentColor로 칠한다.
 * 그래서 부모나 className의 글자색(text-*)으로 색을 바꿀 수 있다.
 */
export function Icon({ name, size = 24, className, label }: IconProps) {
  const mask = `url("${icons[name]}") center / contain no-repeat`
  const style: CSSProperties = {
    width: size,
    height: size,
    mask,
    WebkitMask: mask,
  }

  return (
    <span
      data-icon={name}
      className={['inline-block shrink-0 bg-current', className]
        .filter(Boolean)
        .join(' ')}
      style={style}
      {...(label
        ? { role: 'img', 'aria-label': label }
        : { 'aria-hidden': true })}
    />
  )
}
