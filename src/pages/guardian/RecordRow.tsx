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
export function RecordRow({ record }: { record: AlertRecord }) {
  const text = recordText(record)
  const icon = iconOf(record)
  return (
    <li className="flex items-start gap-2.5 rounded-md bg-guardian-soft px-4 py-2.5 text-body-sm">
      <span className="shrink-0 text-meta font-bold text-guardian-strong">
        {text.time}
      </span>
      <Icon name={icon.name} size={18} className={`mt-px ${icon.className}`} />
      <span>{text.text}</span>
    </li>
  )
}
