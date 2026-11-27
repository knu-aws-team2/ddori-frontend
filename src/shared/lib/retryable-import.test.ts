import { describe, expect, it, vi } from 'vitest'
import { retryableImport } from '@/shared/lib/retryable-import'

describe('retryableImport', () => {
  it('받기에 실패하면 기억하지 않고 다음에 다시 받는다', async () => {
    const importer = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce('module')
    const load = retryableImport(importer)

    await expect(load()).rejects.toThrow('offline')
    await expect(load()).resolves.toBe('module')
    expect(importer).toHaveBeenCalledTimes(2)
  })

  it('한 번 받으면 그 결과를 다시 쓴다', async () => {
    const importer = vi.fn(() => Promise.resolve('module'))
    const load = retryableImport(importer)

    await load()
    await load()
    expect(importer).toHaveBeenCalledTimes(1)
  })
})
