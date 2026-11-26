import type { MockDisasterMessageItem } from '@/entities/admin/api'
import { Icon } from '@/shared/ui/Icon'

type ConversionMeta = {
  label: string
  className: string
}

const CONVERSION_BADGE: Record<string, ConversionMeta> = {
  PENDING: {
    label: '변환 중',
    className: 'bg-warning-soft text-ink',
  },
  DONE: {
    label: '변환 완료',
    className: 'bg-primary-soft text-ink',
  },
  FAILED: {
    label: '기본 문장',
    className: 'bg-danger-subtle text-danger-strong',
  },
}

const STEP_BADGE: Record<string, string> = {
  위급재난: 'bg-danger-subtle text-danger-strong',
  긴급재난: 'bg-accent-soft text-ink',
  안전안내: 'bg-info-soft text-info',
}

function formatIssuedAt(iso?: string): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  const hour = String(date.getHours()).padStart(2, '0')
  const minute = String(date.getMinutes()).padStart(2, '0')
  const second = String(date.getSeconds()).padStart(2, '0')
  return `${month}/${day} ${hour}:${minute}:${second}`
}

function HistorySkeleton() {
  return (
    <div aria-hidden className="mt-4 divide-y divide-surface-sunken">
      {[0, 1, 2].map((index) => (
        <div key={index} className="animate-pulse py-4 first:pt-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="h-5 w-12 rounded-full bg-surface-sunken" />
              <div className="h-5 w-16 rounded-full bg-surface-sunken" />
            </div>
            <div className="h-4 w-24 rounded bg-surface-sunken" />
          </div>
          <div className="mt-2.5 h-4 w-44 rounded bg-surface-sunken" />
          <div className="mt-2.5 h-12 rounded-sm bg-surface-muted" />
        </div>
      ))}
    </div>
  )
}

type MockAlertHistoryPanelProps = {
  items: MockDisasterMessageItem[]
  showList: boolean
  isPending: boolean
  isFetching: boolean
  isError: boolean
  offline: boolean
  hasPendingConversion: boolean
  onRefetch: () => void
  onPrefillDuplicate: (item: MockDisasterMessageItem) => void
}

export function MockAlertHistoryPanel({
  items,
  showList,
  isPending,
  isFetching,
  isError,
  offline,
  hasPendingConversion,
  onRefetch,
  onPrefillDuplicate,
}: MockAlertHistoryPanelProps) {
  return (
    <section
      aria-labelledby="mock-alerts-history-heading"
      className="flex flex-col rounded-card border border-border bg-surface p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2
            id="mock-alerts-history-heading"
            className="text-card-title font-bold text-ink"
          >
            최근 발송 내역
          </h2>
          <p className="mt-0.5 text-caption text-ink-muted">
            {hasPendingConversion
              ? '변환 중인 알림이 있어 3초마다 상태를 갱신해요.'
              : '최근 모의 재난문자 최대 20건을 최신순으로 보여 줘요.'}
          </p>
        </div>

        <button
          type="button"
          onClick={onRefetch}
          disabled={isFetching}
          className="flex min-h-11 cursor-pointer items-center gap-1.5 rounded-sm border border-border bg-surface px-3.5 text-meta font-medium text-ink transition-colors hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Icon name="retry" size={15} />
          {isFetching ? '불러오는 중' : '새로고침'}
        </button>
      </div>

      {isPending ? (
        <>
          <p className="sr-only">최근 모의 재난문자 목록을 불러오고 있어요</p>
          <HistorySkeleton />
        </>
      ) : null}

      {isError ? (
        <div
          role="alert"
          className="mt-4 flex flex-col items-start gap-3 rounded-sm bg-danger-subtle px-4 py-3.5 text-body-sm text-danger-strong"
        >
          <div>
            <p className="font-bold">
              {offline
                ? '인터넷 연결을 확인해 주세요'
                : '발송 내역을 불러오지 못했어요'}
            </p>
            <p className="mt-0.5 text-caption">
              {showList
                ? '마지막으로 불러온 내역을 표시하고 있어요.'
                : offline
                  ? '네트워크가 연결되면 다시 불러올 수 있어요.'
                  : '잠시 뒤 다시 시도해 주세요.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onRefetch}
            className="flex min-h-11 cursor-pointer items-center justify-center rounded-sm bg-ink px-4 text-meta font-bold text-surface transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            다시 불러오기
          </button>
        </div>
      ) : null}

      {showList &&
        (items.length === 0 ? (
          <div className="mt-5 rounded-sm bg-surface-muted px-5 py-10 text-center">
            <p className="text-body font-bold text-ink">
              아직 보낸 모의 재난문자가 없어요
            </p>
            <p className="mt-1.5 text-meta text-ink-muted">
              왼쪽에서 시나리오를 고르거나 내용을 입력해 첫 알림을 보내 보세요.
            </p>
          </div>
        ) : (
          <ol
            aria-label="최근 모의 재난문자 목록"
            className="mt-4 divide-y divide-surface-sunken"
          >
            {items.map((item) => {
              const conversion = CONVERSION_BADGE[
                item.conversionStatus ?? 'PENDING'
              ] ?? {
                label: '변환 중',
                className: 'bg-warning-soft text-ink',
              }
              const stepClass =
                STEP_BADGE[item.emergencyStep ?? ''] ??
                'bg-surface-sunken text-ink-muted'
              const terms = item.terms ?? []

              return (
                <li
                  key={item.alertId ?? item.serialNumber}
                  className="py-4 first:pt-1 last:pb-0"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-body-sm font-bold text-ink">
                        {item.disasterType}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-caption font-bold ${stepClass}`}
                      >
                        {item.emergencyStep}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-caption font-bold ${conversion.className}`}
                      >
                        {conversion.label}
                      </span>
                    </div>

                    <time
                      dateTime={item.issuedAt}
                      className="text-caption text-ink-muted tabular-nums"
                    >
                      {formatIssuedAt(item.issuedAt)}
                    </time>
                  </div>

                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-caption text-ink-muted">
                    <span>{item.regionName}</span>
                    {item.alertId !== undefined ? (
                      <span className="font-mono tabular-nums">
                        #{item.alertId}
                      </span>
                    ) : null}
                    {item.serialNumber ? (
                      <span className="font-mono break-all">
                        {item.serialNumber}
                      </span>
                    ) : null}
                  </div>

                  {item.easyMessage ? (
                    <div className="mt-2.5 rounded-sm bg-surface-muted px-3.5 py-2.5">
                      <p className="text-caption font-bold text-ink-muted">
                        {item.conversionStatus === 'DONE'
                          ? '아이에게 보이는 쉬운 말'
                          : '기본 안내 문장'}
                      </p>
                      <p className="mt-1 text-body-sm text-ink">
                        {item.easyMessage}
                      </p>
                      {terms.length > 0 ? (
                        <ul
                          aria-label="단어 풀이"
                          className="mt-2 flex flex-wrap gap-1.5"
                        >
                          {terms.map((term) => (
                            <li
                              key={term.word}
                              className="rounded-full bg-accent-soft px-2.5 py-0.5 text-caption font-medium text-ink"
                              title={term.meaning}
                            >
                              {term.word}
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </div>
                  ) : null}

                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                    <details className="min-w-0 flex-1 text-caption text-ink-muted">
                      <summary className="inline-flex min-h-11 cursor-pointer list-none items-center font-medium text-ink-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink">
                        원래 재난문자 보기
                      </summary>
                      <p className="mt-1 rounded-sm bg-surface-sunken px-3 py-2 text-caption text-ink">
                        {item.originalMessage}
                      </p>
                    </details>

                    <button
                      type="button"
                      onClick={() => onPrefillDuplicate(item)}
                      className="flex min-h-11 shrink-0 cursor-pointer items-center rounded-sm px-3 text-caption font-bold text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                    >
                      같은 번호로 채우기
                    </button>
                  </div>
                </li>
              )
            })}
          </ol>
        ))}

      <div className="mt-5 rounded-sm bg-surface-muted px-4 py-3 text-caption text-ink-muted">
        공용 DB에 저장되어 같은 지역 아이가 모두 받아요. 시연 문구 앞에는
        [시연]을 붙여 구분해 주세요.
      </div>
    </section>
  )
}
