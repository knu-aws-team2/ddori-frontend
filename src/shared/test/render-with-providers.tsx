import { QueryClientProvider } from '@tanstack/react-query'
import { render, type RenderResult } from '@testing-library/react'
import {
  createMemoryRouter,
  RouterProvider,
  type RouteObject,
} from 'react-router'
import { createQueryClient } from '@/shared/lib/query-client'

/** 테스트마다 새 QueryClient(재시도 없음)와 메모리 라우터로 화면을 띄운다. */
export function renderWithProviders(
  routes: RouteObject[],
  options: { initialEntries?: string[] } = {},
): RenderResult {
  const queryClient = createQueryClient()
  const defaults = queryClient.getDefaultOptions()
  queryClient.setDefaultOptions({
    ...defaults,
    queries: { ...defaults.queries, retry: false },
  })
  const router = createMemoryRouter(routes, {
    initialEntries: options.initialEntries,
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
}
