import { guardianAlertMessages as m } from '@/features/guardian-alerts/messages'
import { useGuardianStatus } from '@/features/guardian-alerts/use-guardian-status'
import { GuardianPageHeader } from '@/pages/guardian/GuardianPageHeader'
import { ProblemBox } from '@/pages/guardian/ProblemBox'
import { RecordRow } from '@/pages/guardian/RecordRow'
import { Icon } from '@/shared/ui/Icon'

type Status = ReturnType<typeof useGuardianStatus>

/**
 * P-05 기록(/guardian/history). Figma 54:787(기록), 54:851(기록 없음).
 * 보호자 알림 조회(최근 7일, 최대 20건)와 실시간 스트림을 현황 화면과 같은 훅(useGuardianStatus)으로 받고,
 * 알림 전체의 알림 수신, 아이 응답, 응답 없음을 최신순 한 목록(history)으로 보여 준다.
 *
 * 시안과 다른 점: "배지 지급", "행동 카드 모두 완료" 줄은 보호자 API 에 없는 값이라 두지 않는다.
 */
export function GuardianHistoryPage() {
  const status = useGuardianStatus()

  return (
    <main className="flex flex-col gap-3 pt-7.5">
      <GuardianPageHeader childName={status.children[0]?.childName} />

      <h1
        id="guardian-history"
        className="mt-3 font-display text-title-sm text-ink"
      >
        {m.historyHeading}
      </h1>

      {status.connectionNotice ? (
        <p className="flex items-center gap-1.5 text-meta text-ink-muted">
          <Icon name="status" size={16} />
          {status.connectionNotice}
        </p>
      ) : null}

      <HistoryBody status={status} />
    </main>
  )
}

function HistoryBody({ status }: { status: Status }) {
  if (status.mode === 'loading') {
    return (
      <p aria-busy className="py-10 text-center text-body text-ink-muted">
        {m.historyLoading}
      </p>
    )
  }
  if (status.mode === 'error') {
    return (
      <ProblemBox
        message={
          status.problem === 'offline' ? m.historyOffline : m.historyError
        }
        retryLabel={m.historyRetry}
        onRetry={status.retry}
      />
    )
  }

  const { history } = status
  return (
    <>
      {status.problem ? (
        <ProblemBox
          message={
            status.problem === 'offline'
              ? m.historyStaleOffline
              : m.historyStaleError
          }
          retryLabel={m.historyRetry}
          onRetry={status.retry}
        />
      ) : null}

      {history.length === 0 ? (
        <p className="rounded-card bg-guardian-soft px-4 py-7.5 text-center text-body text-ink-muted">
          {m.historyEmpty}
        </p>
      ) : (
        <ol aria-labelledby="guardian-history" className="flex flex-col gap-2">
          {history.map((record) => {
            const childId =
              record.kind === 'alert-received' ? 0 : record.childId
            return (
              <RecordRow
                key={`${record.alertId}-${record.kind}-${childId}-${record.at}`}
                record={record}
              />
            )
          })}
        </ol>
      )}
    </>
  )
}
