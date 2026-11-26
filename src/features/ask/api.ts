import { useMutation } from '@tanstack/react-query'

// 도우미 Q&A(ASK-01). backend API(#38)가 아직 없어서 요청과 응답 모양은 가정한 것이다.
// backend가 정해지면 이 파일과 src/mocks/ask.ts만 고친다.
export type AskAnswer = {
  answer: string
  /** 근거가 된 행동요령 이름. 근거를 못 찾으면 빈 배열 */
  sources: string[]
}

export function useAskToto() {
  return useMutation({
    mutationFn: async (question: string): Promise<AskAnswer> => {
      const response = await fetch('/api/children/me/questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question }),
      })
      if (!response.ok) throw new Error(`요청 실패: ${response.status}`)
      return (await response.json()) as AskAnswer
    },
  })
}
