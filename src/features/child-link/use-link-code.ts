import { useMutation } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { reissueLinkCode } from '@/features/child-link/api'
import {
  readIssuedLinkCode,
  type IssuedLinkCode,
} from '@/features/child-link/link-code'
import { generalErrorMessage, messages } from '@/features/child-link/messages'
import { ErrorCode, hasErrorCode } from '@/shared/api/api-error'

const TICK_MS = 1000

/**
 * 아이 한 명의 연결 코드, 남은 시간, 재발급.
 * 코드는 이 훅의 상태에만 둔다. 화면을 벗어나면 사라지고 재발급으로만 다시 받는다.
 * 만료되면 코드를 지우고 expired 를 true 로 한다. 남은 시간은 formatRemaining(remainingMs) 로 쓴다.
 * 아이가 바뀌면 화면에서 key 로 새로 그린다(initial 은 처음 그릴 때만 읽는다).
 */
export function useLinkCode(
  childId: number,
  /** 등록 응답에서 받은 코드. */
  initial: IssuedLinkCode | null = null,
) {
  const [issued, setIssued] = useState(initial)
  const [now, setNow] = useState(() => Date.now())
  const [expired, setExpired] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  // 상태가 다시 그려지기 전에 두 번 눌러도 한 번만 보낸다.
  const submittingRef = useRef(false)
  // 응답(코드)이 mutation 캐시에 남지 않게 한다.
  const reissue = useMutation({ mutationFn: reissueLinkCode, gcTime: 0 })

  useEffect(() => {
    if (!issued) return undefined
    const check = () => {
      const current = Date.now()
      setNow(current)
      if (current >= issued.deadline) {
        setIssued(null)
        setNotice(null)
        setExpired(true)
      }
    }
    const timer = window.setInterval(check, TICK_MS)
    return () => window.clearInterval(timer)
  }, [issued])

  async function requestNewCode(): Promise<void> {
    if (submittingRef.current) return
    submittingRef.current = true
    setError(null)
    setNotice(null)
    try {
      const next = readIssuedLinkCode(await reissue.mutateAsync(childId))
      // 서버에서는 이미 새 코드가 나갔으므로 이전 코드는 감춘다.
      setIssued(next)
      setNow(Date.now())
      setExpired(false)
      if (next) setNotice(messages.reissued)
      else setError(messages.noLinkCode)
    } catch (caught) {
      if (hasErrorCode(caught, ErrorCode.CHILD_NOT_FOUND)) {
        setIssued(null)
        setError(messages.childNotFound)
      } else {
        setError(generalErrorMessage(caught))
      }
    } finally {
      reissue.reset()
      submittingRef.current = false
    }
  }

  return {
    /** 보여 줄 코드와 감출 시각. 없거나 만료됐으면 null. */
    issued,
    remainingMs: issued ? Math.max(0, issued.deadline - now) : 0,
    expired,
    /** 재발급 성공 안내. */
    notice,
    error,
    reissue: requestNewCode,
    isPending: reissue.isPending,
  }
}
