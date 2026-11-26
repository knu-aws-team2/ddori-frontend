import { Link } from 'react-router'
import { badgeImageByCode } from '@/features/training/section-meta'
import type { LessonCompletion } from '@/features/training/types'
import totoCheer from '@/shared/assets/characters/toto-cheer.png'
import { Button } from '@/shared/ui/Button'
import { Icon } from '@/shared/ui/Icon'

type LessonResultProps = {
  title: string
  result: LessonCompletion
  /** 처음에 틀린 문제 수 */
  wrongCount: number
  backTo: string
}

const linkButton = [
  'flex h-16 w-full items-center justify-center rounded-lg font-display text-button shadow-raised',
  'transition-transform active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink',
].join(' ')

/** 레슨을 다 맞힌 뒤 보이는 결과(TRAIN-03). 히어로 카드는 K-04 "괜찮아요 누른 뒤"를 따른다. */
export function LessonResult({
  title,
  result,
  wrongCount,
  backTo,
}: LessonResultProps) {
  const badge = result.newBadge
  const badgeImage = badge ? badgeImageByCode[badge.code] : undefined

  return (
    <section
      aria-labelledby="result-title"
      className="flex flex-col gap-4 pt-6"
    >
      <div className="flex flex-col items-center rounded-hero bg-success-status px-6 pt-6 pb-7 text-center">
        <span className="flex size-48 items-center justify-center rounded-full bg-primary">
          <img
            src={totoCheer}
            alt=""
            className="h-52 w-auto max-w-none object-contain"
          />
        </span>
        <h1 id="result-title" className="mt-3 font-display text-hero text-ink">
          {result.alreadyCompleted ? '다시 풀기 끝!' : '레슨 완료!'}
        </h1>
        <p className="mt-1 text-body text-ink">
          {title}
          {wrongCount === 0 ? ', 한 번에 다 맞혔어요' : ', 끝까지 해냈어요'}
        </p>
      </div>

      <dl className="grid grid-cols-2 gap-3">
        <div className="rounded-card bg-accent-soft px-4 py-3.5">
          <dt className="text-meta text-ink-muted">받은 포인트</dt>
          <dd className="font-display text-hero text-ink">
            +{result.pointsEarned}P
          </dd>
        </div>
        <div className="rounded-card bg-info-soft px-4 py-3.5">
          <dt className="text-meta text-ink-muted">
            {result.leveledUp ? '레벨이 올랐어요!' : '내 레벨'}
          </dt>
          <dd className="font-display text-title-sm leading-normal text-info">
            LV.{result.level} {result.levelTitle}
          </dd>
          <dd className="text-meta text-ink-muted">
            모은 포인트 {result.totalPoints}P
          </dd>
        </div>
      </dl>

      {badge ? (
        <div className="flex items-center gap-3 rounded-card bg-accent-soft px-4 py-3">
          {badgeImage ? (
            <img src={badgeImage} alt="" className="size-14 object-contain" />
          ) : (
            <Icon name="badge" size={28} className="text-ink" />
          )}
          <p className="font-display text-title-sm text-ink">
            {badge.name} 배지를 받았어요!
          </p>
        </div>
      ) : null}

      <div className="mt-2 flex flex-col gap-3">
        {result.nextLessonId ? (
          <Link
            to={`/child/learn/lessons/${result.nextLessonId}`}
            className={`${linkButton} bg-primary text-ink`}
          >
            다음 레슨 하기
          </Link>
        ) : null}
        <Link
          to={backTo}
          className={`${linkButton} ${result.nextLessonId ? 'bg-surface' : 'bg-primary'} text-ink`}
        >
          레슨 목록으로
        </Link>
      </div>
    </section>
  )
}

/** 결과를 저장하는 동안, 저장에 실패했을 때 */
export function LessonResultPending({
  failed,
  onRetry,
}: {
  failed: boolean
  onRetry: () => void
}) {
  return (
    <section className="flex flex-col items-center gap-4 pt-24 text-center">
      <img src={totoCheer} alt="" className="h-40 w-auto" />
      <p className="font-display text-hero text-ink">
        {failed ? '결과를 저장하지 못했어요' : '결과를 저장하고 있어요'}
      </p>
      {failed ? (
        <>
          <p className="text-body text-ink-muted">
            인터넷을 확인하고 다시 눌러 주세요.
          </p>
          <Button className="mt-2" onClick={onRetry}>
            다시 저장하기
          </Button>
        </>
      ) : null}
    </section>
  )
}
