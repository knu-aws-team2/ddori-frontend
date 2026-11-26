import type { ReplyStatus } from '@/entities/alert/api'
import { alertMessages } from '@/features/child-alerts/messages'

// 응답 버튼을 누른 뒤의 상태를 화면(K-02~K-04)이 바로 쓸 수 있는 한 가지 값으로 정리한다.

/** 못 보낸 이유. notFound 는 응답할 수 없는 알림(ALERT_NOT_FOUND)이다. */
export type ReplyFailureReason = 'offline' | 'timeout' | 'notFound' | 'general'

/** 위치만 못 보냈을 때. unavailable 은 위치를 못 찾았고, notSent 는 찾았지만 보내지 못했다. */
export type LocationNotice = 'unavailable' | 'notSent'

/** useAlertReply 가 들고 있는 값과 서버가 저장한 응답. */
export type ReplyProgress = {
  /** 서버가 저장한 응답(상세의 myReply). */
  saved: ReplyStatus | null
  /** 위치 없이 보내는 응답이 남아 있으면 마지막에 누른 값. 없으면 null. */
  sending: ReplyStatus | null
  /** 보내는 요청이 오래 걸린다. */
  slow: boolean
  /** 위치를 찾는 중이거나, 찾은 위치를 붙여 보내는 중이다. */
  sendingLocation: boolean
  locationNotice: LocationNotice | null
  failure: { status: ReplyStatus; reason: ReplyFailureReason } | null
}

/**
 * - `none`: 아직 응답하지 않았다(K-02).
 * - `saving`: 누른 값을 보내는 중이다. status 는 누른 값이다.
 * - `safe`: "괜찮아요"가 저장됐다(K-04).
 * - `help`: "도와줘요"가 저장됐다(K-03). 위치까지 보냈거나 위치를 보낼 일이 없다.
 * - `helpLocating`: "도와줘요"는 저장됐고 위치를 찾거나 보내는 중이다(K-03).
 * - `helpLocationFailed`: "도와줘요"는 저장됐지만 위치는 못 보냈다(K-03). retryLocation 으로 다시 보낼 수 있다.
 * - `error`: 누른 값을 못 보냈다. canRetry 면 retry 로 다시 보낸다. 저장된 값(saved)은 그대로다.
 */
export type ReplyView =
  | { kind: 'none' }
  | { kind: 'saving'; status: ReplyStatus; slow: boolean }
  | { kind: 'safe' }
  | { kind: 'help' }
  | { kind: 'helpLocating' }
  | { kind: 'helpLocationFailed'; reason: LocationNotice }
  | {
      kind: 'error'
      status: ReplyStatus
      reason: ReplyFailureReason
      canRetry: boolean
      saved: ReplyStatus | null
    }

/** 못 보낸 것이 가장 앞이고, 그다음 보내는 중, 저장된 값 순서로 본다. */
export function replyViewOf(progress: ReplyProgress): ReplyView {
  const { saved, sending, slow, sendingLocation, locationNotice, failure } =
    progress
  if (failure) {
    return {
      kind: 'error',
      status: failure.status,
      reason: failure.reason,
      canRetry: failure.reason !== 'notFound',
      saved,
    }
  }
  if (sending) return { kind: 'saving', status: sending, slow }
  if (saved === 'SAFE') return { kind: 'safe' }
  if (saved === 'HELP') {
    if (sendingLocation) return { kind: 'helpLocating' }
    if (locationNotice) {
      return { kind: 'helpLocationFailed', reason: locationNotice }
    }
    return { kind: 'help' }
  }
  return { kind: 'none' }
}

const FAILURE_MESSAGES: Record<ReplyFailureReason, string> = {
  offline: alertMessages.replyFailedOffline,
  timeout: alertMessages.replyFailedTimeout,
  general: alertMessages.replyFailedGeneral,
  notFound: alertMessages.replyNotFound,
}

/** 상태 영역(role="status", 오류면 role="alert")에 보여 줄 문구. 없으면 null. */
export function replyViewMessage(view: ReplyView): string | null {
  switch (view.kind) {
    case 'none':
      return null
    case 'saving':
      return view.slow ? alertMessages.replySlow : alertMessages.replySending
    case 'safe':
      return alertMessages.replySavedSafe
    case 'help':
      return alertMessages.replySavedHelp
    case 'helpLocating':
      return `${alertMessages.replySavedHelp} ${alertMessages.replyLocating}`
    case 'helpLocationFailed':
      return alertMessages.locationNotSent
    case 'error':
      return view.reason === 'notFound'
        ? FAILURE_MESSAGES.notFound
        : `${alertMessages.replyFailed} ${FAILURE_MESSAGES[view.reason]}`
  }
}
