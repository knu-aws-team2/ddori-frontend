import { useId, useState } from 'react'
import type { AlertTerm } from '@/entities/alert/api'
import { splitByTerms } from '@/features/child-alerts/highlight-terms'
import { alertMessages } from '@/features/child-alerts/messages'
import { Icon } from '@/shared/ui/Icon'

type Props = {
  message: string
  terms: readonly AlertTerm[]
}

/**
 * 원래 문자 카드(Figma 49:134). 단어 풀이가 있는 낱말은 노란 밑줄로 강조하고, 풀이는 제목 줄의 "어려운 말 뜻"을 눌러 펼친다.
 * Figma 는 풀이를 늘 펼쳐 두지만, 풀이가 쌓이면 괜찮아요, 도와줘요 버튼이 첫 화면 밖으로 밀려서 접어 둔다.
 * 쉬운 말로 바뀌어 풀이가 생겨도 제목 줄에 버튼만 생기므로 아래 버튼 자리가 움직이지 않는다.
 * Figma 는 K-02 "기존 재난안내 문자", K-03 "원래 문자"로 달라서 "원래 문자"로 맞췄다.
 */
export function OriginalMessageCard({ message, terms }: Props) {
  const [open, setOpen] = useState(false)
  const listId = useId()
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
      {/* 풀이 버튼(32px)이 생겨도 줄 높이가 같도록 처음부터 min-h-8 로 둔다 */}
      <div className="flex min-h-8 items-center justify-between gap-2">
        <h2
          id="original-message-heading"
          className="flex items-center gap-1.5 font-display text-label text-ink-muted"
        >
          <Icon name="message" size={18} />
          {alertMessages.originalHeading}
        </h2>
        {explained.length > 0 && (
          // 보이는 알약은 32px 이고, after 로 위아래를 넓혀 누르는 자리는 44px 이다
          <button
            type="button"
            aria-expanded={open}
            aria-controls={listId}
            onClick={() => setOpen((value) => !value)}
            className="relative flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-full border-2 border-dashed border-accent bg-accent-soft pr-2 pl-2.5 text-body-sm font-medium text-ink after:absolute after:-inset-y-1.5 after:inset-x-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            <Icon name="bulb" size={16} className="shrink-0" />
            {alertMessages.termsToggle}
            <Icon
              name="arrow-right"
              size={14}
              className={`shrink-0 transition-transform duration-150 ease-snappy motion-reduce:transition-none ${open ? '-rotate-90' : 'rotate-90'}`}
            />
          </button>
        )}
      </div>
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
          id={listId}
          hidden={!open}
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
