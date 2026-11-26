import { useState } from 'react'
import { useNavigate } from 'react-router'
import { signupDoneMessages as m } from '@/features/child-link/messages'
import type { RegisteredChild } from '@/features/child-link/use-register-child'
import { paths } from '@/shared/lib/paths'
import { Button } from '@/shared/ui/Button'
import { HeroCard } from '@/shared/ui/HeroCard'
import { LinkCodePanel } from '@/pages/auth/LinkCodePanel'
import { RegisterChildForm } from '@/pages/auth/RegisterChildForm'

/**
 * S-05 가입 완료, 아이 연결 코드(/signup/done, Figma 64:511). 보호자만 들어온다.
 * 시안은 바로 코드를 보여 주지만, 코드는 아이를 등록해야 나온다(backend 는 아이 이름과 지역이 있어야 코드를 만든다).
 * 그래서 두 단계로 둔다. 1) 아이 이름과 사는 곳을 넣고 등록 2) 받은 코드 6칸과 남은 시간.
 * 홈으로 가기는 등록 전에도 누를 수 있다(아이는 나중에 등록해도 된다).
 * 등록한 아이와 코드는 이 화면의 상태에만 둔다. 새로고침하면 사라지고 첫 단계로 돌아간다.
 */
export function SignupDonePage() {
  const navigate = useNavigate()
  const [child, setChild] = useState<RegisteredChild | null>(null)

  return (
    <main className="flex min-h-dvh flex-col gap-6 pt-7.5 pb-10">
      <h1 className="sr-only">{m.heading}</h1>
      <HeroCard
        character="riri"
        tone="pink"
        title={m.heroTitle}
        description={child ? m.heroCode : m.heroRegister}
      />
      {child ? (
        <LinkCodePanel key={child.id} child={child} />
      ) : (
        <RegisterChildForm onRegistered={setChild} />
      )}
      <div className="mt-auto pt-4">
        {/* 코드를 받기 전에는 연결 코드 만들기가 먼저라 홈으로 가기를 옅은 분홍(guardian-muted) 보조 버튼으로 둔다.
            공통 Button 에 연분홍이 없어 이 화면에서만 색을 덮는다(! 로 Button 기본 색보다 앞서게) */}
        <Button
          color="pink"
          className={child ? undefined : 'bg-guardian-muted! shadow-none!'}
          onClick={() => void navigate(paths.guardianHome, { replace: true })}
        >
          {m.home}
        </Button>
      </div>
    </main>
  )
}
