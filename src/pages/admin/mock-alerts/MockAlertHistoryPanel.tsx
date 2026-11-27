import { useId, useState } from 'react'
import type { MockDisasterMessageItem } from '@/entities/admin/api'
import {
  disasterVisual,
  focusRing,
  panel,
  pill,
} from '@/pages/admin/mock-alerts/disaster-meta'
import { Icon } from '@/shared/ui/Icon'

type ConversionMeta = {
  label: string
  className: string
  done?: boolean
}

const CONVERSION_BADGE: Record<string, ConversionMeta> = {
  PENDING: {
    label: '변환 중',
    className: 'bg-warning-soft text-ink',
  },
  DONE: {
    label: '변환 완료',
    className: 'bg-primary-soft text-ink',
    done: true,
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
    <div aria-hidden className="flex flex-col gap-3">
      {[0, 1, 2].map((index) => (
        <div key={index} className={`${panel} animate-pulse p-5`}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="size-9 rounded-[10px] bg-surface-sunken" />
              <div className="space-y-1.5">
                <div className="h-4 w-32 rounded bg-surface-sunken" />
                <div className="h-3 w-40 rounded bg-surface-sunken" />
              </div>
            </div>
            <div className="h-3.5 w-20 rounded bg-surface-sunken" />
          </div>
          <div className="mt-3.5 h-10 rounded-sm bg-surface-muted" />
        </div>
      ))}
    </div>
  )
}

function HistoryCard({
  item,
  onPrefillDuplicate,
}: {
  item: MockDisasterMessageItem
  onPrefillDuplicate: (item: MockDisasterMessageItem) => void
}) {
  const [showOriginal, setShowOriginal] = useState(false)
  const originalId = useId()
  const visual = disasterVisual(item.disasterType)
  const conversion = CONVERSION_BADGE[item.conversionStatus ?? 'PENDING'] ?? {
    label: '변환 중',
    className: 'bg-warning-soft text-ink',
  }
  const stepClass =
    STEP_BADGE[item.emergencyStep ?? ''] ?? 'bg-surface-sunken text-ink-muted'
  const terms = item.terms ?? []

  return (
    <li className={`${panel} flex flex-col gap-3.5 p-5`}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span
            aria-hidden
            className={`flex size-9 shrink-0 items-center justify-center rounded-[10px] ${visual.tone}`}
          >
            <Icon name={visual.icon} size={18} />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-body-sm font-bold text-ink">
                {item.disasterType}
              </span>
              <span className={`${pill} ${stepClass}`}>
                {item.emergencyStep}
              </span>
              <span className={`${pill} ${conversion.className}`}>
                {conversion.done ? (
                  <Icon name="check" size={12} className="text-success" />
                ) : null}
                {conversion.label}
              </span>
            </div>

            <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-caption text-ink-muted">
              <span className="inline-flex items-center gap-1">
                <Icon name="pin" size={12} />
                {item.regionName}
              </span>
              {item.serialNumber ? (
                <span className="font-mono break-all">{item.serialNumber}</span>
              ) : item.alertId !== undefined ? (
                <span className="font-mono tabular-nums">#{item.alertId}</span>
              ) : null}
            </div>
          </div>
        </div>

        <time
          dateTime={item.issuedAt}
          className="shrink-0 text-caption text-ink-muted tabular-nums"
        >
          {formatIssuedAt(item.issuedAt)}
        </time>
      </div>

      {item.easyMessage ? (
        <div className="flex flex-col gap-2">
          <p className="text-body-sm leading-relaxed text-ink">
            {item.easyMessage}
          </p>
          {terms.length > 0 ? (
            <ul aria-label="단어 풀이" className="flex flex-wrap gap-1.5">
              {terms.map((term) => (
                <li
                  key={term.word}
                  className="rounded-full border border-accent/60 bg-accent-soft px-2.5 py-0.5 text-caption font-medium text-ink"
                  title={term.meaning}
                >
                  {term.word}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      <div className="flex flex-col gap-2.5 border-t border-surface-sunken pt-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            aria-expanded={showOriginal}
            aria-controls={originalId}
            onClick={() => setShowOriginal((open) => !open)}
            className={`inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-sm text-caption font-medium text-ink-muted transition-colors hover:text-ink ${focusRing}`}
          >
            <Icon name="message" size={14} />
            {showOriginal ? '원문 숨기기' : '원문 보기'}
          </button>

          <button
            type="button"
            onClick={() => onPrefillDuplicate(item)}
            className={`inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-sm border border-border bg-surface px-3 text-caption font-medium text-ink transition-colors hover:bg-surface-muted ${focusRing}`}
          >
            <Icon name="edit" size={13} />
            같은 번호 채우기
          </button>
        </div>

        {showOriginal ? (
          <p
            id={originalId}
            className="rounded-sm bg-surface-muted px-3.5 py-2.5 text-caption leading-relaxed text-ink"
          >
            {item.originalMessage}
          </p>
        ) : null}
      </div>
    </li>
  )
}

type MockAlertHistoryPanelProps = {
  items: MockDisasterMessageItem[]
  showList: boolean
  isPending: boolean
  isFetching: boolean
  isError: boolean
  offline: boolean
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
  onRefetch,
  onPrefillDuplicate,
}: MockAlertHistoryPanelProps) {
  return (
    <section
      aria-labelledby="mock-alerts-history-heading"
      className="flex min-w-0 flex-col gap-3.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2
          id="mock-alerts-history-heading"
          className="text-title-sm font-bold text-ink"
        >
          최근 발송 내역
        </h2>

        <button
          type="button"
          onClick={onRefetch}
          disabled={isFetching}
          className={`flex min-h-11 cursor-pointer items-center gap-1.5 rounded-sm border border-border bg-surface px-3.5 text-meta font-medium text-ink transition-colors enabled:hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-60 ${focusRing}`}
        >
          <Icon name="refresh" size={15} />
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
          className="flex flex-col items-start gap-3 rounded-md border border-danger-soft bg-danger-subtle px-5 py-4 text-body-sm text-danger-strong"
        >
          <p className="flex items-center gap-2 font-bold">
            <Icon name="warning" size={16} />
            {offline
              ? '인터넷 연결을 확인해 주세요'
              : '발송 내역을 불러오지 못했어요'}
          </p>
          <button
            type="button"
            onClick={onRefetch}
            className={`flex min-h-11 cursor-pointer items-center justify-center rounded-sm bg-ink px-4 text-meta font-bold text-surface transition-opacity hover:opacity-90 ${focusRing}`}
          >
            다시 불러오기
          </button>
        </div>
      ) : null}

      {showList &&
        (items.length === 0 ? (
          <div
            className={`${panel} flex flex-col items-center px-6 py-14 text-center`}
          >
            <span className="flex size-11 items-center justify-center rounded-full bg-surface-sunken text-ink-muted">
              <Icon name="bell" size={20} />
            </span>
            <p className="mt-3 text-body-sm font-bold text-ink">
              보낸 모의 재난문자가 없어요
            </p>
          </div>
        ) : (
          <ol
            aria-label="최근 모의 재난문자 목록"
            className="flex flex-col gap-3"
          >
            {items.map((item) => (
              <HistoryCard
                key={item.alertId ?? item.serialNumber}
                item={item}
                onPrefillDuplicate={onPrefillDuplicate}
              />
            ))}
          </ol>
        ))}
    </section>
  )
}
