/** 학습 잠금을 확인하는 동안(K-07). 훈련이나 잠금 카드가 잠깐 보였다 바뀌지 않게 자리만 잡는다. */
export function LockChecking() {
  return (
    <div className="mt-5">
      <p className="sr-only">훈련을 열 수 있는지 보고 있어요</p>
      <div
        aria-hidden
        className="h-72 animate-pulse rounded-hero bg-surface-sunken"
      />
    </div>
  )
}
