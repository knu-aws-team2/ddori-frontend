// MSW 핸들러가 쓰는 메모리 속 재난 알림. resetMockDb 가 resetMockAlerts 로 처음 상태로 돌린다.
// 응답 규칙은 backend README 의 "아이 지역과 재난 알림 조회" 절을 따른다.
import type { components } from '@/shared/api/schema'

type ChildAlertResponse = components['schemas']['ChildAlertResponse']
type ChildAlertDetailResponse =
  components['schemas']['ChildAlertDetailResponse']
type MockDisasterMessageItemResponse =
  components['schemas']['MockDisasterMessageItemResponse']
type MockDisasterMessageRequest =
  components['schemas']['MockDisasterMessageRequest']
type MockDisasterMessageResponse =
  components['schemas']['MockDisasterMessageResponse']
type Term = components['schemas']['Term']
type ActionCardResponse = components['schemas']['ActionCardResponse']
type AlertReplyResponse = components['schemas']['AlertReplyResponse']
type ReplyLocation = components['schemas']['ReplyLocation']
type ReplyStatus = 'SAFE' | 'HELP'
type ConversionStatus = 'PENDING' | 'DONE' | 'FAILED'

export type MockAlert = {
  id: number
  /** 일련번호. 모의 재난문자는 MOCK-으로 시작한다. */
  serialNumber?: string
  /** 수신 지역. 여러 지역은 쉼표로 나눈다. `전체` 는 모든 지역이다. */
  regionName: string
  disasterType: string
  emergencyStep: string
  /** 받은 시각(밀리초). */
  issuedAt: number
  originalMessage: string
  conversionStatus: ConversionStatus
  /** 변환이 끝나면(DONE) 보여 줄 쉬운 말과 단어 풀이. */
  converted: { easyMessage: string; terms: Term[] }
  /** PENDING 일 때 단건 조회를 몇 번 더 받으면 DONE 이 되는지. null 이면 바뀌지 않는다. */
  pendingReadsLeft: number | null
}

const MINUTE_MS = 60 * 1000
const DAY_MS = 24 * 60 * MINUTE_MS
const ALERT_WINDOW_MS = 7 * DAY_MS
const MAX_LIST_SIZE = 20

// backend 처럼 변환 전(PENDING)이나 실패(FAILED)면 재난 종류별 기본 문장을 쓴다.
const DEFAULT_MESSAGES: Readonly<Record<string, string>> = {
  // backend FallbackSentences 와 같은 문장이다(#156). 원문을 모르는 기본 문장이라 행동 안내를 넣지 않는다.
  지진: '땅이 흔들리는 지진 알림이 왔어요. 가까운 어른과 함께 안내를 확인해요.',
  호우: '비가 많이 온다는 알림이 왔어요. 물가에 가지 말고 안전한 곳에 있어요.',
  폭염: '아주 더운 날이라는 알림이 왔어요. 물을 자주 마시고 그늘에 있어요.',
}
const FALLBACK_MESSAGE =
  '재난 알림이 왔어요. 어른 말을 잘 듣고 안전한 곳에 있어요.'

function defaultMessage(disasterType: string): string {
  return Object.hasOwn(DEFAULT_MESSAGES, disasterType)
    ? (DEFAULT_MESSAGES[disasterType] ?? FALLBACK_MESSAGE)
    : FALLBACK_MESSAGE
}

// backend 처럼 재난 종류로 행동 카드 묶음을 고른다. 문장은 backend 의 R__seed_action_cards.sql(sentence) 그대로다.
// 종류별 묶음: 지진은 EARTHQUAKE, 호우, 홍수, 태풍, 산사태는 WATER, 화재는 FIRE, 폭염은 HEAT. 그 밖의 종류는 카드가 없다(빈 배열).
const EARTHQUAKE_CARDS: readonly string[] = [
  '책상 밑으로 들어가 다리를 잡아요',
  '흔들림이 멈추면 계단으로 나가요',
  // 원문 "건물 밖에서는 가방이나 손으로 머리를 보호"의 조건을 살린 문장이다(#156, backend 시드도 같이 고친다)
  '밖에 나오면 가방으로 머리를 감싸요',
  '운동장처럼 넓은 곳으로 가요',
]
const WATER_CARDS: readonly string[] = [
  '밖으로 나가지 말고 안에 있어요',
  '창문과 물가에서 멀리 떨어져요',
  '젖은 손으로 전기를 만지지 않아요',
  '물이 차오르면 높은 곳으로 가요',
]
const FIRE_CARDS: readonly string[] = [
  '불이 나면 "불이야!" 외쳐요',
  '문 손잡이가 뜨거우면 열지 않아요',
  '몸을 낮추고 계단으로 나가요',
  '밖에 나온 뒤 119에 전화해요',
]
const HEAT_CARDS: readonly string[] = [
  '되도록 밖에서 놀지 않아요',
  '물을 자주 많이 마셔요',
  '나갈 때는 모자와 물병을 챙겨요',
  '어지러우면 시원한 곳에서 쉬어요',
]
const ACTION_CARDS: Readonly<Record<string, readonly string[]>> = {
  지진: EARTHQUAKE_CARDS,
  호우: WATER_CARDS,
  홍수: WATER_CARDS,
  태풍: WATER_CARDS,
  산사태: WATER_CARDS,
  화재: FIRE_CARDS,
  폭염: HEAT_CARDS,
}

function actionCardsFor(disasterType: string): ActionCardResponse[] {
  const texts = Object.hasOwn(ACTION_CARDS, disasterType)
    ? (ACTION_CARDS[disasterType] ?? [])
    : []
  return texts.map((text, index) => ({ step: index + 1, text }))
}

/** 대구광역시 북구 김아이가 받는 알림과 받지 않는 알림. */
function seedAlerts(now: number): MockAlert[] {
  return [
    {
      // 열면 변환 중(PENDING)이다가 단건 조회 두 번 뒤 DONE 이 된다.
      id: 5,
      serialNumber: 'MOCK-seed-quake',
      regionName: '대구광역시 북구',
      disasterType: '지진',
      emergencyStep: '긴급재난',
      issuedAt: now - 5 * MINUTE_MS,
      originalMessage:
        '[행정안전부] 오늘 10:12 대구 북구 북쪽 4km 지역 규모 3.5 지진 발생. 낙하물로부터 몸 보호에 유의 바랍니다.',
      conversionStatus: 'PENDING',
      converted: {
        easyMessage:
          '대구 북구에서 땅이 흔들렸어요. 책상 밑에 들어가 머리를 지켜요.',
        terms: [
          { word: '규모', meaning: '지진이 얼마나 센지 나타내는 숫자예요.' },
          { word: '낙하물', meaning: '위에서 떨어지는 물건이에요.' },
        ],
      },
      pendingReadsLeft: 2,
    },
    {
      id: 3,
      serialNumber: 'MOCK-seed-rain',
      regionName: '대구광역시',
      disasterType: '호우',
      emergencyStep: '안전안내',
      issuedAt: now - 2 * 60 * MINUTE_MS,
      originalMessage:
        '[대구광역시] 오늘 15시 호우경보 발효. 하천변 산책로 이용을 자제하고 안전에 유의 바랍니다.',
      conversionStatus: 'DONE',
      converted: {
        easyMessage:
          '대구에 비가 아주 많이 와요. 냇가나 강 근처에 가지 말아요.',
        terms: [
          {
            word: '호우경보',
            meaning: '비가 아주 많이 올 때 조심하라고 알리는 거예요.',
          },
          { word: '하천변', meaning: '냇물이나 강 옆이에요.' },
        ],
      },
      pendingReadsLeft: null,
    },
    {
      // 변환에 실패해서 기본 문장만 나간다.
      id: 2,
      regionName: '대구광역시 북구,대구광역시 중구',
      disasterType: '폭염',
      emergencyStep: '안전안내',
      issuedAt: now - DAY_MS,
      originalMessage:
        '[대구광역시] 폭염경보 발효 중. 낮 시간대 야외활동 자제, 충분한 물 마시기 등 건강에 유의 바랍니다.',
      conversionStatus: 'FAILED',
      converted: { easyMessage: '', terms: [] },
      pendingReadsLeft: null,
    },
    {
      // 아이콘이 없는 재난 종류이고 단어 풀이가 없다.
      id: 7,
      regionName: '전체',
      disasterType: '미세먼지',
      emergencyStep: '안전안내',
      issuedAt: now - 3 * DAY_MS,
      originalMessage:
        '[환경부] 오늘 미세먼지 농도가 높습니다. 외출 시 마스크를 착용하세요.',
      conversionStatus: 'DONE',
      converted: {
        easyMessage: '오늘은 공기가 나빠요. 밖에 나갈 때 마스크를 써요.',
        terms: [],
      },
      pendingReadsLeft: null,
    },
    {
      // 다른 지역 알림이라 김아이는 받지 않는다(단건은 404).
      id: 1,
      regionName: '서울특별시 종로구',
      disasterType: '화재',
      emergencyStep: '긴급재난',
      issuedAt: now - 30 * MINUTE_MS,
      originalMessage:
        '[종로구청] 종로구 일대 화재 발생. 인근 주민은 창문을 닫고 안전에 유의 바랍니다.',
      conversionStatus: 'DONE',
      converted: { easyMessage: '종로구에 불이 났어요.', terms: [] },
      pendingReadsLeft: null,
    },
    {
      // 7일이 지나 목록에 없고 단건도 404 다.
      id: 6,
      regionName: '대구광역시 북구',
      disasterType: '호우',
      emergencyStep: '안전안내',
      issuedAt: now - 8 * DAY_MS,
      originalMessage: '[대구광역시] 호우주의보 발효.',
      conversionStatus: 'DONE',
      converted: { easyMessage: '비가 많이 와요.', terms: [] },
      pendingReadsLeft: null,
    },
  ]
}

let alerts: MockAlert[] = []
let nextMockAlertId = 100
let nextMockSerialSeq = 1

type MockReply = {
  status: ReplyStatus
  location: ReplyLocation | null
  respondedAt: string
}

/** (아이 id, 알림 id) 마다 한 줄. */
let replies = new Map<string, MockReply>()

const replyKey = (childId: number, alertId: number) => `${childId}:${alertId}`

export function resetMockAlerts(): void {
  alerts = seedAlerts(Date.now())
  replies = new Map()
  nextMockAlertId = 100
  nextMockSerialSeq = 1
}

/**
 * 시나리오에서 "가장 최근 알림"을 더한다. 같은 id 가 이미 있으면(여러 번 불러도) 한 번만 더한다.
 * 수신 지역은 김아이와 같은 대구광역시 북구, 받은 시각은 지금이다.
 */
export function ensureLatestAlert(
  alert: Omit<MockAlert, 'regionName' | 'issuedAt'>,
): void {
  if (alerts.some((item) => item.id === alert.id)) return
  alerts = [
    ...alerts,
    { ...alert, regionName: '대구광역시 북구', issuedAt: Date.now() },
  ]
}

/**
 * backend 의 수신 규칙: 수신 지역을 쉼표로 나눠, 띄어쓰기 단위로 앞부분이 같으면 받는다.
 * `전체` 는 모든 지역이 받는다. (옛 시도 이름 별칭은 흉내 내지 않는다.)
 */
function receives(childRegion: string, alertRegion: string): boolean {
  const child = childRegion.split(' ')
  return alertRegion.split(',').some((part) => {
    const target = part.trim()
    if (target === '전체') return true
    const words = target.split(' ')
    return words.every((word, index) => child[index] === word)
  })
}

function isRecent(alert: MockAlert, now: number): boolean {
  return now - alert.issuedAt <= ALERT_WINDOW_MS
}

function toResponse(alert: MockAlert): ChildAlertResponse {
  const done = alert.conversionStatus === 'DONE'
  return {
    id: alert.id,
    disasterType: alert.disasterType,
    emergencyStep: alert.emergencyStep,
    issuedAt: new Date(alert.issuedAt).toISOString(),
    conversionStatus: alert.conversionStatus,
    easyMessage: done
      ? alert.converted.easyMessage
      : defaultMessage(alert.disasterType),
    terms: done ? alert.converted.terms : [],
    originalMessage: alert.originalMessage,
    remindCount: 0,
    // 명세 타입에는 null 이 없지만 backend 는 재알림이 없으면 null 을 준다.
    lastRemindedAt: null as unknown as string,
  }
}

/** 지역이 없는 아이는 빈 목록이다. */
export function listAlertsFor(regionName: string | null): ChildAlertResponse[] {
  if (!regionName) return []
  const now = Date.now()
  return alerts
    .filter((alert) => isRecent(alert, now))
    .filter((alert) => receives(regionName, alert.regionName))
    .sort((a, b) => b.issuedAt - a.issuedAt)
    .slice(0, MAX_LIST_SIZE)
    .map(toResponse)
}

/** 아이가 받은 알림. 없거나, 내 지역이 아니거나, 7일이 지났거나, 지역이 없는 아이면 undefined. */
function findReceivedAlert(
  regionName: string | null,
  alertId: number,
): MockAlert | undefined {
  if (!regionName) return undefined
  const alert = alerts.find((item) => item.id === alertId)
  if (!alert || !isRecent(alert, Date.now())) return undefined
  if (!receives(regionName, alert.regionName)) return undefined
  return alert
}

/** 아이가 받은 알림인지만 본다. readAlertFor 와 달리 PENDING 변환 진행을 줄이지 않는다. */
export function hasReceivedAlert(
  child: { regionName: string | null },
  alertId: number,
): boolean {
  return findReceivedAlert(child.regionName, alertId) !== undefined
}

function toReplyResponse(
  alertId: number,
  reply: MockReply,
): AlertReplyResponse {
  return {
    alertId,
    status: reply.status,
    // 명세 타입에는 null 이 없지만 backend 는 위치가 없으면 null 을 준다.
    location: reply.location ?? (null as unknown as ReplyLocation),
    respondedAt: reply.respondedAt,
  }
}

/**
 * 단건 조회. 받지 않은 알림이면 undefined.
 * PENDING 알림은 조회할 때마다 변환이 조금씩 진행된다. myReply 는 이 아이의 응답이고 없으면 null 이다.
 */
export function readAlertFor(
  child: { id: number; regionName: string | null },
  alertId: number,
): ChildAlertDetailResponse | undefined {
  const alert = findReceivedAlert(child.regionName, alertId)
  if (!alert) return undefined
  const response = toResponse(alert)
  const reply = replies.get(replyKey(child.id, alert.id))
  if (alert.conversionStatus === 'PENDING' && alert.pendingReadsLeft !== null) {
    alert.pendingReadsLeft -= 1
    if (alert.pendingReadsLeft <= 0) alert.conversionStatus = 'DONE'
  }
  return {
    ...response,
    myReply: reply
      ? toReplyResponse(alert.id, reply)
      : (null as unknown as AlertReplyResponse),
    actionCards: actionCardsFor(alert.disasterType),
  }
}

const sameLocation = (a: ReplyLocation | null, b: ReplyLocation | null) =>
  a?.latitude === b?.latitude &&
  a?.longitude === b?.longitude &&
  a?.accuracyMeters === b?.accuracyMeters

/**
 * backend 처럼 응답을 저장한다. 받지 않은 알림이면 undefined(저장하지 않는다).
 * SAFE 는 위치를 지우고, 위치 없는 HELP 는 이전 위치를 남긴다. 결과가 같으면 respondedAt 을 바꾸지 않는다.
 */
export function saveReplyFor(
  child: { id: number; regionName: string | null },
  alertId: number,
  status: ReplyStatus,
  location: ReplyLocation | null,
): AlertReplyResponse | undefined {
  const alert = findReceivedAlert(child.regionName, alertId)
  if (!alert) return undefined
  const key = replyKey(child.id, alertId)
  const previous = replies.get(key)
  const nextLocation =
    status === 'SAFE' ? null : (location ?? previous?.location ?? null)
  const unchanged =
    previous?.status === status && sameLocation(previous.location, nextLocation)
  const saved: MockReply = unchanged
    ? previous
    : { status, location: nextLocation, respondedAt: new Date().toISOString() }
  replies.set(key, saved)
  return toReplyResponse(alertId, saved)
}

/** 테스트에서 서버에 남은 응답(위치 포함)을 볼 때 쓴다. */
export function mockReplyOf(
  childId: number,
  alertId: number,
): MockReply | undefined {
  return replies.get(replyKey(childId, alertId))
}

/** 테스트에서 알림을 더하거나 바꿀 때 쓴다. */
export function putMockAlert(alert: MockAlert): void {
  alerts = [...alerts.filter((item) => item.id !== alert.id), alert]
}

function toMockItemResponse(alert: MockAlert): MockDisasterMessageItemResponse {
  const done = alert.conversionStatus === 'DONE'
  return {
    alertId: alert.id,
    serialNumber: alert.serialNumber ?? `MOCK-${alert.id}`,
    regionName: alert.regionName,
    emergencyStep: alert.emergencyStep,
    disasterType: alert.disasterType,
    originalMessage: alert.originalMessage,
    issuedAt: new Date(alert.issuedAt).toISOString(),
    conversionStatus: alert.conversionStatus,
    easyMessage: done
      ? alert.converted.easyMessage
      : defaultMessage(alert.disasterType),
    terms: done ? alert.converted.terms : [],
  }
}

/** 관리자용 최근 모의 재난문자 목록(MOCK- 접두어, 최신순 최대 20건). */
export function listRecentMockAlerts(): MockDisasterMessageItemResponse[] {
  return alerts
    .filter((alert) => alert.serialNumber?.startsWith('MOCK-'))
    .sort((a, b) => b.issuedAt - a.issuedAt || b.id - a.id)
    .slice(0, MAX_LIST_SIZE)
    .map((alert) => {
      const item = toMockItemResponse(alert)
      if (
        alert.conversionStatus === 'PENDING' &&
        alert.pendingReadsLeft !== null
      ) {
        alert.pendingReadsLeft -= 1
        if (alert.pendingReadsLeft <= 0) alert.conversionStatus = 'DONE'
      }
      return item
    })
}

/** 관리자용 모의 재난문자 발송. 같은 serialNumber 가 이미 있으면 created: false 로 돌려준다. */
export function createMockDisasterAlert(
  request: MockDisasterMessageRequest,
): MockDisasterMessageResponse {
  let serialNumber = request.serialNumber
  if (!serialNumber) {
    do {
      serialNumber = `MOCK-auto-${nextMockSerialSeq++}`
    } while (alerts.some((item) => item.serialNumber === serialNumber))
  }
  const existing = alerts.find((item) => item.serialNumber === serialNumber)
  if (existing) {
    return {
      alertId: existing.id,
      serialNumber,
      created: false,
    }
  }
  const id = nextMockAlertId++
  const createdAlert: MockAlert = {
    id,
    serialNumber,
    regionName: request.regionName,
    disasterType: request.disasterType,
    emergencyStep: request.emergencyStep,
    issuedAt: Date.now(),
    originalMessage: request.message,
    conversionStatus: 'PENDING',
    converted: {
      easyMessage: `${request.regionName}에 ${request.disasterType} 알림이 왔어요. 어른 말을 잘 듣고 안전한 곳에 있어요.`,
      terms: [],
    },
    pendingReadsLeft: 1,
  }
  alerts = [createdAlert, ...alerts]
  return {
    alertId: id,
    serialNumber,
    created: true,
  }
}
