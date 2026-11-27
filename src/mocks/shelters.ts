import { http, HttpResponse, type RequestHandler } from 'msw'
import type { Shelter } from '@/entities/shelter/api'
import { authenticateChild, authenticateGuardian, problem } from '@/mocks/auth'
import { findChildOf } from '@/mocks/db'

/**
 * 대구광역시 북구 지진 옥외대피소 목데이터.
 * backend R__seed_shelters.sql 의 실제 데이터를 이름 순서대로 옮겼다.
 */
export const mockDaeguBukguShelters: readonly Shelter[] = [
  {
    id: 36,
    name: '경진초등학교',
    address: '대구광역시 북구 경진로12길 5',
    latitude: 35.89190519,
    longitude: 128.6178959,
    type: '운동장',
  },
  {
    id: 40,
    name: '복현초등학교',
    address: '대구광역시 북구 공항로 58',
    latitude: 35.89795562,
    longitude: 128.6214879,
    type: '운동장',
  },
  {
    id: 34,
    name: '북대구초등학교',
    address: '대구광역시 북구 동북로37길 68',
    latitude: 35.90391217,
    longitude: 128.6098332,
    type: '운동장',
  },
  {
    id: 33,
    name: '산격중학교',
    address: '대구광역시 북구 동북로31길 29',
    latitude: 35.9025115,
    longitude: 128.6089144,
    type: '운동장',
  },
  {
    id: 35,
    name: '산격초등학교',
    address: '대구광역시 북구 산격로10길 14',
    latitude: 35.89441673,
    longitude: 128.606952,
    type: '운동장',
  },
  {
    id: 10,
    name: '침산공원 야외공연장',
    address: '대구광역시 북구 침산남로9길 118',
    latitude: 35.89550354,
    longitude: 128.5845737,
    type: '공원',
  },
]

const SEED_REGION = '대구광역시 북구'

function sheltersOf(regionName: string | null) {
  return regionName === SEED_REGION ? mockDaeguBukguShelters : []
}

/**
 * 대피소 MSW 핸들러.
 * backend ChildShelterService 와 같이 대구광역시 북구 아이에게만 목록을 주고,
 * 다른 지역이나 지역이 없는 아이는 빈 배열을 돌려준다. 보호자용은 경로의 아이 지역을 기준으로 같은 목록을 준다.
 */
export const shelterHandlers: RequestHandler[] = [
  http.get('/api/children/me/shelters', ({ request }) => {
    const auth = authenticateChild(request)
    if ('error' in auth) return auth.error
    return HttpResponse.json(sheltersOf(auth.child.regionName))
  }),

  // backend 처럼 남의 아이와 없는 아이는 둘 다 404 CHILD_NOT_FOUND 다.
  http.get(
    '/api/guardians/me/children/:childId/shelters',
    ({ request, params }) => {
      const auth = authenticateGuardian(request)
      if ('error' in auth) return auth.error
      const child = findChildOf(auth.guardian.id, Number(params.childId))
      if (!child) {
        return problem(404, 'CHILD_NOT_FOUND', '아이를 찾을 수 없어요.')
      }
      return HttpResponse.json(sheltersOf(child.regionName))
    },
  ),
]
