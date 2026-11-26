import type { AlertTerm } from '@/entities/alert/api'
import { splitByTerms } from '@/features/child-alerts/highlight-terms'
import { alertMessages } from '@/features/child-alerts/messages'
import { Icon } from '@/shared/ui/Icon'

type Props = {
  message: string
  terms: readonly AlertTerm[]
}

/**
 * 원래 문자 카드(Figma 49:134). 단어 풀이가 있는 낱말은 노란 밑줄로 강조하고, 아래에 풀이를 둔다.
 * Figma 는 K-02 "기존 재난안내 문자", K-03 "원래 문자"로 달라서 "원래 문자"로 맞췄다.
 */
export function OriginalMessageCard({ message, terms }: Props) {
  const explained = terms.filter(
    (term): term is { word: string; meaning: string } =>
      Boolean(term.word?.trim() && term.meaning?.trim()),
  )
  const parts = splitByTerms(
    message,
    explained.map((term) => term.word),
  )
  return (
    <section
      aria-labelledby="original-message-heading"
      className="flex flex-col gap-2 rounded-card bg-surface-muted p-4"
    >
      <h2
        id="original-message-heading"
        className="flex items-center gap-1.5 font-display text-label text-ink-muted"
      >
        <Icon name="message" size={18} />
        {alertMessages.originalHeading}
      </h2>
      <p className="text-meta text-ink-muted">
        {parts.map((part, index) =>
          part.term ? (
            <strong
              key={index}
              className="font-bold text-ink underline decoration-accent decoration-8 [text-decoration-skip-ink:none]"
            >
              {part.text}
            </strong>
          ) : (
            <span key={index}>{part.text}</span>
          ),
        )}
      </p>
      {explained.length > 0 && (
        <ul
          aria-label={alertMessages.termsHeading}
          className="flex flex-col gap-2"
        >
          {explained.map((term) => (
            <li
              key={term.word}
              className="flex items-center gap-1.5 rounded-sm border-2 border-dashed border-accent bg-accent-soft px-2.5 py-2 text-body-sm font-medium text-ink"
            >
              <Icon name="bulb" size={18} className="shrink-0" />
              <span className="min-w-0 flex-1">
                {term.word}: {term.meaning}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
