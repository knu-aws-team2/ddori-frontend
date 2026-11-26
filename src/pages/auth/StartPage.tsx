import { Link } from 'react-router'
import riri from '@/shared/assets/characters/riri.png'
import toto from '@/shared/assets/characters/toto.png'
import { paths } from '@/shared/lib/paths'
import { Button } from '@/shared/ui/Button'

const focusRing =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink'

const characters = [
  { name: '또또', image: toto, badge: 'bg-primary-soft' },
  { name: '리리', image: riri, badge: 'bg-guardian-muted' },
] as const

/**
 * S-01 시작화면(/). Figma 62:443.
 * 시작하기는 보호자 가입(/signup)으로 간다. 아이는 보호자가 가입한 뒤 연결 코드로 들어온다.
 * (Figma 에는 시작하기 버튼이 없지만 요청으로 다시 둔다)
 * 화면 높이가 작으면 내용이 넘쳐 스크롤되고, 크면 버튼이 화면 아래에 붙고
 * 로고부터 소개 문구까지는 그 위 남는 공간의 가운데로 내려온다.
 */
export function StartPage() {
  return (
    <main className="flex min-h-dvh flex-col pt-[calc(70px+env(safe-area-inset-top))] pb-[calc(40px+env(safe-area-inset-bottom))]">
      {/* 로고부터 소개 문구까지는 남는 높이의 가운데에 둔다(요청으로 Figma 보다 아래로 내림) */}
      <div className="flex flex-1 flex-col justify-center">
        {/* Figma 55:1965: Cafe24 Ssurround Bold 80px, 줄 높이 1.2, 자간 0 */}
        <h1 className="text-center font-logo text-logo font-bold text-ink">
          <span aria-hidden="true">DDORI</span>
          <span className="sr-only">또리</span>
        </h1>

        <ul className="mt-16 flex items-end justify-center gap-2">
          {characters.map((c) => (
            <li key={c.name} className="flex w-38 flex-col items-center">
              <img src={c.image} alt={c.name} className="h-auto w-full" />
              {/* 이름은 이미지 alt 로 읽히므로 배지는 화면에만 보인다 */}
              <span
                aria-hidden="true"
                className={`mt-2 rounded-full px-3 py-0.5 font-display text-body-sm text-ink ${c.badge}`}
              >
                {c.name}
              </span>
            </li>
          ))}
        </ul>

        <p className="mt-10 text-center text-body-sm leading-relaxed text-ink-muted">
          <span className="block">어려운 재난문자를 쉬운 말로,</span>
          <span className="block">보호자에게는 바로 연결</span>
        </p>
      </div>

      <div className="pt-10">
        <Button to={paths.signup} color="ink">
          시작하기
        </Button>
        <p className="mt-1 flex items-center justify-center gap-1 text-meta text-ink-muted">
          이미 계정이 있나요?
          <Link
            to={paths.guardianLogin}
            className={`inline-flex min-h-11 items-center px-1 font-bold text-ink underline underline-offset-2 ${focusRing}`}
          >
            로그인
          </Link>
        </p>
      </div>
    </main>
  )
}
