import type { RequestHandler } from 'msw'
import { askHandlers } from '@/mocks/ask'
import { trainingHandlers } from '@/mocks/training'

/** 기본(default) 시나리오. 테스트도 이 핸들러로 시작한다. API 핸들러는 API 를 쓰는 이슈에서 넣는다. */
export const handlers: RequestHandler[] = [...trainingHandlers, ...askHandlers]
