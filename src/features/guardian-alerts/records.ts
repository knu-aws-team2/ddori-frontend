import type { GuardianAlert } from '@/entities/alert/api'
import { parseUtc } from '@/shared/lib/format-seoul-time'

// 현황 화면(P-02~P-04) 아래 "최근 기록" 목록. 새 API 없이 지금 받은 알림 한 건의 값으로 만든다.
// - 알림 수신: 알림의 issuedAt
// - 아이 응답: 아이의 reply.respondedAt. 마지막 응답 하나만 있다(backend 가 이전 응답을 주지 않는다).
// - 응답 없음(재알림): 아이의 noResponseSince(처음 응답 없음이 된 시각)와 지금까지의 remindCount.
//   회차마다의 시각은 없어 한 줄로 만든다. 뒤에 응답했어도 지나간 일이라 그대로 둔다.
// 위치는 담지 않는다(목록에는 상태만 보여 준다).

export type AlertRecord =
  | { kind: 'alert-received'; at: string; disasterType: string }
  | {
      kind: 'reply'
      at: string
      childId: number
      childName: string
      status: 'SAFE' | 'HELP'
    }
  | {
      kind: 'no-response'
      at: string
      childId: number
      childName: string
      remindCount: number
    }

// 시각이 같으면 일어난 순서(알림 수신, 응답 없음, 응답)의 반대로 둔다. 최신순 목록이라 나중 일이 위다.
const ORDER: Record<AlertRecord['kind'], number> = {
  'alert-received': 0,
  'no-response': 1,
  reply: 2,
}

/**
 * 알림 한 건의 기록을 최신순(시각이 늦은 것부터)으로 만든다.
 * 시각을 읽지 못하는 값과 id 가 없는 아이는 줄 세울 수 없어 뺀다.
 */
export function alertRecordsOf(
  alert: GuardianAlert | null | undefined,
): AlertRecord[] {
  if (!alert) return []
  const records: AlertRecord[] = []
  if (alert.issuedAt) {
    records.push({
      kind: 'alert-received',
      at: alert.issuedAt,
      disasterType: alert.disasterType ?? '',
    })
  }
  for (const child of alert.children ?? []) {
    if (typeof child.childId !== 'number') continue
    const childName = child.childName ?? ''
    if (child.noResponseSince) {
      records.push({
        kind: 'no-response',
        at: child.noResponseSince,
        childId: child.childId,
        childName,
        remindCount: child.remindCount ?? 0,
      })
    }
    const reply = child.reply ?? null
    if (reply?.status && reply.respondedAt) {
      records.push({
        kind: 'reply',
        at: reply.respondedAt,
        childId: child.childId,
        childName,
        status: reply.status,
      })
    }
  }
  return records
    .map((record) => ({ record, time: parseUtc(record.at) }))
    .filter(({ time }) => Number.isFinite(time))
    .sort(
      (a, b) =>
        b.time - a.time ||
        ORDER[b.record.kind] - ORDER[a.record.kind] ||
        childIdOf(a.record) - childIdOf(b.record),
    )
    .map(({ record }) => record)
}

function childIdOf(record: AlertRecord): number {
  return record.kind === 'alert-received' ? 0 : record.childId
}
