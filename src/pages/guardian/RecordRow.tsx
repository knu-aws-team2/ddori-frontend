import type { AlertRecord } from '@/features/guardian-alerts/records'
import { recordText } from '@/features/guardian-alerts/status-text'
import { Icon, type IconName } from '@/shared/ui/Icon'

function iconOf(record: AlertRecord): { name: IconName; className: string } {
  switch (record.kind) {
    case 'alert-received':
      return { name: 'bell', className: 'text-guardian-strong' }
    case 'no-response':
      return { name: 'clock', className: 'text-guardian-strong' }
    case 'reply':
      return record.status === 'HELP'
        ? { name: 'help', className: 'text-danger' }
        : { name: 'smile', className: 'text-guardian-strong' }
  }
}

/**
 * Figma Row/기록(48:171). 연분홍 줄에 분홍 시각, 아이콘, 내용을 둔다.
 * 보호자 현황(P-02~P-04)의 최근 기록과 기록 화면(P-05)이 같이 쓴다. 아이콘은 장식이라 읽지 않는다.
 */
export function RecordRow({
  record,
  fresh = false,
}: {
  record: AlertRecord
  /** 화면을 보는 동안 새로 온 줄이면 한 번 올라온다(#125). */
  fresh?: boolean
}) {
  const text = recordText(record)
  const icon = iconOf(record)
  // 도와줘요 응답 줄은 목록에서 바로 찾도록 P-04 위치 카드와 같은 연한 빨강으로 칠한다
  const help = record.kind === 'reply' && record.status === 'HELP'
  return (
    <li
      data-fresh={fresh || undefined}
      data-help={help || undefined}
      className={[
        'flex items-start gap-2.5 rounded-md px-4 py-2.5 text-body-sm',
        help ? 'bg-danger-subtle' : 'bg-guardian-soft',
        fresh && 'animate-record-in motion-reduce:animate-none',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <span
        className={`shrink-0 text-meta font-bold ${help ? 'text-danger-strong' : 'text-guardian-strong'}`}
      >
        {text.time}
      </span>
      <Icon name={icon.name} size={18} className={`mt-px ${icon.className}`} />
      <span>{text.text}</span>
    </li>
  )
}
