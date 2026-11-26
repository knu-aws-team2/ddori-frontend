// MSW 핸들러가 쓰는 보호자 아이 상태(GET /api/guardians/me/alerts)와 실시간 스트림 흉내.
// resetMockDb 가 resetMockGuardianAlerts 로 처음 상태로 돌린다.
// 아이 쪽 응답(alerts.ts)과는 따로 둔다. 화면의 여러 상태(괜찮아요, 도와줘요, 위치 없음, 응답 전, 응답 없음)를 한 번에 보이려는 값이다.
// 가장 최근 알림(5번 지진)에 김아이가 도와줘요로 답해 있어, /guardian 은 긴급(P-04)이다. 다른 상태는 guardian-live, empty 시나리오로 본다.
import type { SseSink } from '@/mocks/sse'
import type { components } from '@/shared/api/schema'

type GuardianAlertResponse = components['schemas']['GuardianAlertResponse']
type ChildReply = components['schemas']['ChildReply']
type ReplyLocation = components['schemas']['ReplyLocation']

const MINUTE_MS = 60 * 1000
const DAY_MS = 24 * 60 * MINUTE_MS

/** mockGuardian(id 1) 의 아이 중 지역이 있는 김아이. */
const CHILD = { childId: 10, childName: '김아이' } as const
const GUARDIAN_ID = 1

/** 도와줘요 위치(대구 북구 근처). */
export const mockHelpLocation: ReplyLocation = {
  latitude: 35.8858,
  longitude: 128.5828,
  accuracyMeters: 25,
}

const iso = (time: number) => new Date(time).toISOString()

// 명세 타입에는 null 이 없지만 backend 는 없으면 null 을 준다.
const NULL = null as unknown as undefined

function child(overrides: Partial<ChildReply>): ChildReply {
  return {
    ...CHILD,
    reply: NULL,
    remindCount: 0,
    noResponseSince: NULL,
    lastRemindedAt: NULL,
    ...overrides,
  }
}

function alert(
  id: number,
  disasterType: string,
  emergencyStep: string,
  issuedAt: number,
  children: ChildReply[],
): GuardianAlertResponse {
  return {
    id,
    disasterType,
    emergencyStep,
    issuedAt: iso(issuedAt),
    originalMessage: `[행정안전부] ${disasterType} 알림`,
    children,
  }
}

/** 최신순. 5 도와줘요(위치 있음), 3 도와줘요(위치 없음), 8 응답 전, 2 응답 없음(재알림 2번), 7 괜찮아요. */
function seedGuardianAlerts(now: number) {
  return [
    alert(5, '지진', '긴급재난', now - 5 * MINUTE_MS, [
      child({
        reply: {
          alertId: 5,
          status: 'HELP',
          location: mockHelpLocation,
          respondedAt: iso(now - 3 * MINUTE_MS + 123),
        },
      }),
    ]),
    alert(3, '호우', '안전안내', now - 2 * 60 * MINUTE_MS, [
      child({
        reply: {
          alertId: 3,
          status: 'HELP',
          location: NULL,
          respondedAt: iso(now - 110 * MINUTE_MS),
        },
      }),
    ]),
    alert(8, '한파', '안전안내', now - 5 * 60 * MINUTE_MS, [child({})]),
    alert(2, '폭염', '안전안내', now - DAY_MS, [
      child({
        remindCount: 2,
        // 재알림 간격은 3분이다. 첫 재알림이 noResponseSince, 두 번째가 lastRemindedAt.
        noResponseSince: iso(now - DAY_MS + 10 * MINUTE_MS),
        lastRemindedAt: iso(now - DAY_MS + 13 * MINUTE_MS),
      }),
    ]),
    alert(7, '미세먼지', '안전안내', now - 3 * DAY_MS, [
      child({
        reply: {
          alertId: 7,
          status: 'SAFE',
          location: NULL,
          respondedAt: iso(now - 3 * DAY_MS + 2 * MINUTE_MS),
        },
      }),
    ]),
  ]
}

let guardianAlerts: GuardianAlertResponse[] = []
let liveScenarioPrepared = false

export function resetMockGuardianAlerts(): void {
  guardianAlerts = seedGuardianAlerts(Date.now())
  liveScenarioPrepared = false
}

/** 보호자의 아이 상태. mockGuardian 만 아이 알림이 있고, 다른 보호자는 빈 배열이다. */
export function listGuardianAlertsFor(
  guardianId: number,
): GuardianAlertResponse[] {
  if (guardianId !== GUARDIAN_ID) return []
  return [...guardianAlerts]
    .sort((a, b) => Date.parse(b.issuedAt ?? '') - Date.parse(a.issuedAt ?? ''))
    .map((item) => structuredClone(item))
}

function updateChild(
  alertId: number,
  update: (child: ChildReply) => ChildReply,
): void {
  guardianAlerts = guardianAlerts.map((item) =>
    item.id !== alertId
      ? item
      : { ...item, children: item.children?.map((c) => update(c)) },
  )
}

// guardian-live 시나리오: 받은 알림이 없는 대기(P-01)에서 시작하고, 스트림을 열면 새 지진 알림(alert-received)부터 차례로 이벤트가 온다.
const LIVE_ALERT_ID = 9
const LIVE_STEP_MS = 3_000

/**
 * guardian-live 를 처음 부를 때 받은 알림을 모두 지운다. 가장 최근 알림이 있으면 대기(P-01)가 되지 않아서다.
 * 한 번만 지우므로, 스트림이 다시 연결되어도 이미 온 새 알림은 남는다.
 */
export function prepareLiveScenario(): void {
  if (liveScenarioPrepared) return
  liveScenarioPrepared = true
  guardianAlerts = []
}

/** guardian-live 의 새 알림을 맨 위에 둔다. 이미 있으면 그대로 둔다. */
function ensureLiveAlert(): void {
  if (guardianAlerts.some((item) => item.id === LIVE_ALERT_ID)) return
  guardianAlerts = [
    alert(LIVE_ALERT_ID, '지진', '위급재난', Date.now(), [child({})]),
    ...guardianAlerts,
  ]
}

/**
 * 3초마다: 새 알림(alert-received) → 응답 없음(재알림 1번) → 괜찮아요 → 도와줘요(위치 있음) → 위치만 바뀜.
 * 이벤트를 보내기 전에 조회 값도 같이 바꿔, 다시 연결해 조회해도 같은 상태가 보이게 한다.
 */
export function runLiveTimeline(sink: SseSink): () => void {
  const steps: Array<() => void> = [
    () => {
      ensureLiveAlert()
      const live = guardianAlerts.find((item) => item.id === LIVE_ALERT_ID)
      sink.send('alert-received', {
        alertId: LIVE_ALERT_ID,
        disasterType: live?.disasterType ?? '지진',
        issuedAt: live?.issuedAt ?? iso(Date.now()),
        childIds: [CHILD.childId],
      })
    },
    () => {
      const remindedAt = iso(Date.now())
      updateChild(LIVE_ALERT_ID, (c) =>
        c.reply
          ? c
          : {
              ...c,
              remindCount: 1,
              noResponseSince: c.noResponseSince || remindedAt,
              lastRemindedAt: remindedAt,
            },
      )
      sink.send('no-response', {
        alertId: LIVE_ALERT_ID,
        childId: CHILD.childId,
        remindCount: 1,
        maxRemindCount: 2,
        remindedAt,
        last: false,
      })
    },
    () => sendReply(sink, 'SAFE', null, true),
    () => sendReply(sink, 'HELP', mockHelpLocation, true),
    () =>
      sendReply(
        sink,
        'HELP',
        { latitude: 35.8862, longitude: 128.5835, accuracyMeters: 12 },
        false,
      ),
  ]
  const timers = steps.map((step, index) =>
    setTimeout(step, LIVE_STEP_MS * (index + 1)),
  )
  return () => timers.forEach((timer) => clearTimeout(timer))
}

function sendReply(
  sink: SseSink,
  status: 'SAFE' | 'HELP',
  location: ReplyLocation | null,
  statusChanged: boolean,
): void {
  const respondedAt = iso(Date.now())
  updateChild(LIVE_ALERT_ID, (c) => ({
    ...c,
    reply: {
      alertId: LIVE_ALERT_ID,
      status,
      location: location ?? NULL,
      respondedAt,
    },
  }))
  sink.send('reply-changed', {
    alertId: LIVE_ALERT_ID,
    childId: CHILD.childId,
    status,
    location,
    respondedAt,
    statusChanged,
  })
}
