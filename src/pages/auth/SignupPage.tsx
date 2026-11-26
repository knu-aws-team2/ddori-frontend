import { signupScreenMessages as m } from '@/features/auth/messages'
import { BackButton } from '@/pages/auth/login-parts'
import { SignupForm } from '@/pages/auth/SignupForm'

/**
 * S-04 보호자 회원가입(/signup, Figma 64:453). 위 30px, 아래 40px, 칸 사이 16px. 내용이 길면 화면이 스크롤된다.
 * 시안과 다른 점은 SignupForm 주석에 있다.
 */
export function SignupPage() {
  return (
    <main className="flex min-h-dvh flex-col gap-4 pt-7.5 pb-10">
      <BackButton />
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-hero text-ink">{m.title}</h1>
        <p className="text-body-sm text-ink-muted">{m.subtitle}</p>
      </div>
      <SignupForm />
    </main>
  )
}
