import { useSearchParams } from 'react-router'
import { loginScreenMessages as m } from '@/features/auth/messages'
import { RoleSegmented, type Role } from '@/shared/ui/RoleSegmented'
import { ChildLoginForm } from '@/pages/auth/ChildLoginForm'
import { GuardianLoginForm } from '@/pages/auth/GuardianLoginForm'
import { AgeNotice, BackButton, Greeting } from '@/pages/auth/login-parts'

/**
 * S-02 보호자 로그인(/login, Figma 62:465), S-03 아이 연결 코드 로그인(/login?role=child, Figma 62:500).
 * 역할(Segmented/역할)을 바꾸면 주소를 replace 로 바꾼다. 다른 역할의 입력값은 남기지 않는다.
 * 보이는 제목은 두 화면이 같아서, 어느 화면인지 알리는 h1 은 스크린 리더용으로 둔다.
 * 시안과 다른 점: "이메일" 대신 "아이디"(backend loginId), "비밀번호 찾기" 없음(backend API 없음).
 */
export function LoginPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const role: Role = searchParams.get('role') === 'child' ? 'child' : 'guardian'
  const text = m[role]

  function changeRole(next: Role) {
    setSearchParams(next === 'child' ? { role: 'child' } : {}, {
      replace: true,
    })
  }

  return (
    <main className="flex min-h-dvh flex-col pt-6 pb-6">
      <h1 className="sr-only">{text.heading}</h1>
      <BackButton />
      <div className="mt-4 flex flex-col gap-6">
        <Greeting role={role} subtitle={text.subtitle} />
        <RoleSegmented value={role} onChange={changeRole} label={m.roleLabel} />
        {role === 'child' ? <ChildLoginForm /> : <GuardianLoginForm />}
      </div>
      <div className="mt-auto pt-10">
        <AgeNotice role={role} />
      </div>
    </main>
  )
}
