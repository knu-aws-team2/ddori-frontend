import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, type RenderResult } from '@testing-library/react'
import {
  createMemoryRouter,
  RouterProvider,
  type RouteObject,
} from 'react-router'
import { createQueryClient } from '@/shared/lib/query-client'

// 테스트마다 만든 QueryClient. 테스트가 끝나면 캐시와 진행 중인 조회를 비워 다음 테스트로 넘기지 않는다.
const queryClients = new Set<QueryClient>()

export function clearTestQueryClients(): void {
  for (const client of queryClients) client.clear()
  queryClients.clear()
}

/** 테스트마다 새 QueryClient(재시도 없음)와 메모리 라우터로 화면을 띄운다. */
export function renderWithProviders(
  routes: RouteObject[],
  options: { initialEntries?: string[] } = {},
): RenderResult & {
  router: ReturnType<typeof createMemoryRouter>
  queryClient: QueryClient
} {
  const queryClient = createQueryClient()
  queryClients.add(queryClient)
  const defaults = queryClient.getDefaultOptions()
  queryClient.setDefaultOptions({
    ...defaults,
    queries: { ...defaults.queries, retry: false },
  })
  const router = createMemoryRouter(routes, {
    initialEntries: options.initialEntries,
  })
  return {
    ...render(
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    ),
    router,
    queryClient,
  }
}
