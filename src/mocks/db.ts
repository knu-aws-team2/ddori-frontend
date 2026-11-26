import { resetMockAlerts } from '@/mocks/alerts'
import { resetMockGuardianAlerts } from '@/mocks/guardian-alerts'

// MSW 핸들러가 쓰는 메모리 속 보호자 계정과 아이, 재난 알림(alerts.ts), 보호자 아이 상태(guardian-alerts.ts). 테스트마다 resetMockDb 로 처음 상태로 돌린다.
// 개발 서버에서는 새로고침하면 처음 상태로 돌아간다.

export type MockGuardian = {
  id: number
  loginId: string
  password: string
  name: string
}

export type MockChild = {
  id: number
  guardianId: number
  name: string
  regionName: string | null
  linkCode: string | null
  /** 연결 코드 만료 시각(밀리초). */
  linkCodeExpiresAt: number | null
}

/** 개발 서버(?scenario=default)와 테스트에서 쓰는 가짜 보호자 계정. 실제 backend 에는 없다. */
export const mockGuardian: MockGuardian = {
  id: 1,
  loginId: 'guardian1',
  password: 'password123',
  name: '김보호',
}

/** mockGuardian 이 처음부터 등록해 둔 아이. 두 번째 아이는 지역이 없던 시절에 만든 아이다. */
export const mockChildren: readonly Omit<
  MockChild,
  'linkCode' | 'linkCodeExpiresAt'
>[] = [
  { id: 10, guardianId: 1, name: '김아이', regionName: '대구광역시 북구' },
  { id: 11, guardianId: 1, name: '김둘째', regionName: null },
]

const LINK_CODE_LIFETIME_MS = 10 * 60 * 1000
// 앞자리 0 이 있는 코드(012345)부터 차례로 낸다. 테스트에서 값을 예상할 수 있게 한다.
const FIRST_LINK_CODE = 12_345
const LINK_CODE_STEP = 111_111

/**
 * 개발 서버에서 바로 아이 로그인을 해 볼 수 있게 김아이에게 처음부터 발급해 둔 코드.
 * 다른 코드처럼 10분 동안 한 번만 쓸 수 있고, 새로고침(resetMockDb)하면 다시 생긴다.
 */
export const mockSeedLinkCode = '024680'
const SEED_LINK_CODE_CHILD_ID = 10

let guardians: MockGuardian[] = []
let children: MockChild[] = []
let nextGuardianId = 2
let nextChildId = 12
let nextLinkCode = FIRST_LINK_CODE

export function resetMockDb(): void {
  guardians = [{ ...mockGuardian }]
  children = mockChildren.map((child) =>
    child.id === SEED_LINK_CODE_CHILD_ID
      ? {
          ...child,
          linkCode: mockSeedLinkCode,
          linkCodeExpiresAt: Date.now() + LINK_CODE_LIFETIME_MS,
        }
      : { ...child, linkCode: null, linkCodeExpiresAt: null },
  )
  nextGuardianId = 2
  nextChildId = 12
  nextLinkCode = FIRST_LINK_CODE
  resetMockAlerts()
  resetMockGuardianAlerts()
}

export function findGuardianByLoginId(
  loginId: string,
): MockGuardian | undefined {
  return guardians.find((guardian) => guardian.loginId === loginId)
}

export function findGuardianById(id: number): MockGuardian | undefined {
  return guardians.find((guardian) => guardian.id === id)
}

export function addGuardian(guardian: Omit<MockGuardian, 'id'>): MockGuardian {
  const created = { ...guardian, id: nextGuardianId++ }
  guardians.push(created)
  return created
}

export function findChildOf(
  guardianId: number,
  childId: number,
): MockChild | undefined {
  return children.find(
    (child) => child.guardianId === guardianId && child.id === childId,
  )
}

/** 이 보호자가 등록한 아이(등록한 순서). */
export function listChildrenOf(guardianId: number): MockChild[] {
  return children.filter((child) => child.guardianId === guardianId)
}

export function findChildById(id: number): MockChild | undefined {
  return children.find((child) => child.id === id)
}

/**
 * backend 처럼 연결 코드를 확인하고 바로 버린다(한 번만 쓸 수 있다).
 * 없거나 만료된 코드면 undefined.
 */
export function consumeLinkCode(code: string): MockChild | undefined {
  const child = children.find((item) => item.linkCode === code)
  if (!child || child.linkCodeExpiresAt === null) return undefined
  if (child.linkCodeExpiresAt <= Date.now()) return undefined
  child.linkCode = null
  child.linkCodeExpiresAt = null
  return child
}

/** 새 코드를 내고 이전 코드는 버린다(backend 처럼 이전 코드는 바로 못 쓴다). */
export function issueLinkCode(child: MockChild): {
  linkCode: string
  linkCodeExpiresAt: string
} {
  child.linkCode = String(nextLinkCode).padStart(6, '0')
  child.linkCodeExpiresAt = Date.now() + LINK_CODE_LIFETIME_MS
  nextLinkCode = (nextLinkCode + LINK_CODE_STEP) % 1_000_000
  return {
    linkCode: child.linkCode,
    linkCodeExpiresAt: new Date(child.linkCodeExpiresAt).toISOString(),
  }
}

export function addChild(child: {
  guardianId: number
  name: string
  regionName: string
}): MockChild {
  const created: MockChild = {
    ...child,
    id: nextChildId++,
    linkCode: null,
    linkCodeExpiresAt: null,
  }
  children.push(created)
  return created
}

resetMockDb()
