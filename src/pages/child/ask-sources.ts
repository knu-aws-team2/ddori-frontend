import type { QaResponse, QaSource } from '@/features/ask/api'

export function safeHttpUrl(url?: string): string | null {
  if (!url) return null
  try {
    const parsed = new URL(url)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
      ? parsed.toString()
      : null
  } catch {
    return null
  }
}

export function sourceLabel(source: QaSource): string {
  return source.title?.trim() || source.fileName?.trim() || ''
}

export function normalizeSources(data: QaResponse): QaSource[] {
  if (!data.grounded) return []
  return (data.sources ?? []).filter((source) => Boolean(sourceLabel(source)))
}

export function hasSourceDetails(sources: QaSource[]): boolean {
  return sources.some(
    (source) =>
      Boolean(safeHttpUrl(source.sourceUrl)) ||
      (source.quotes?.some((quote) => quote.trim().length > 0) ?? false),
  )
}
