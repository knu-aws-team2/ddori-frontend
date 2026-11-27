/**
 * 동적 import 를 한 번 받으면 그 결과를 다시 쓰고, 실패하면 기억하지 않아 다음에 다시 받게 한다.
 * React.lazy 는 실패한 import 도 기억해서, 오프라인에서 한 번 실패하면 새로고침 전까지 다시 받지 않는다.
 * 그래서 화면이 다시 마운트될 때 새 lazy 를 만들고 이 함수로 받는다.
 */
export function retryableImport<T>(
  importer: () => Promise<T>,
): () => Promise<T> {
  let pending: Promise<T> | null = null
  return () => {
    pending ??= importer().catch((error: unknown) => {
      pending = null
      throw error
    })
    return pending
  }
}
