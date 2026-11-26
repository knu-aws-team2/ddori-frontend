import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { loginScreenMessages as m } from '@/features/auth/messages'
import riri from '@/shared/assets/characters/riri.png'
import toto from '@/shared/assets/characters/toto.png'
import type { Role } from '@/shared/ui/RoleSegmented'
import { Icon } from '@/shared/ui/Icon'

// S-02, S-03 에만 있는 작은 조각. 공통 컴포넌트(src/shared/ui)에 없어서 화면 쪽에 둔다.

/**
 * 왼쪽 위 원형 뒤로 가기 버튼. 이 앱 안에서 온 화면이 없으면(주소로 바로 들어옴) 시작 화면으로 간다.
 * 역할을 바꾸면 주소가 replace 로 바뀌어 location.key 가 달라지므로, 처음 들어온 때의 값을 기억한다.
 */
export function BackButton() {
  const navigate = useNavigate()
  const location = useLocation()
  // createBrowserRouter, createMemoryRouter 모두 첫 화면의 key 는 'default' 다.
  const [hasPrevious] = useState(() => location.key !== 'default')
  return (
    <button
      type="button"
      aria-label={m.back}
      onClick={() => {
        if (hasPrevious) void navigate(-1)
        else void navigate('/', { replace: true })
      }}
      className="flex size-11 cursor-pointer items-center justify-center rounded-full bg-surface-muted text-ink transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink active:translate-y-px"
    >
      <Icon name="back" />
    </button>
  )
}

const character = {
  child: { circle: 'bg-primary', image: toto },
  guardian: { circle: 'bg-guardian', image: riri },
} as const

/** 캐릭터 원(아이 또또 초록, 보호자 리리 분홍)과 제목, 설명. */
export function Greeting({ role, subtitle }: { role: Role; subtitle: string }) {
  const c = character[role]
  return (
    <div className="flex items-center gap-3">
      <span
        className={`relative size-19 shrink-0 overflow-hidden rounded-full ${c.circle}`}
      >
        <img
          src={c.image}
          alt=""
          className="absolute top-1.5 left-0 w-full max-w-none"
        />
      </span>
      <div className="flex min-w-0 flex-col gap-0.5">
        <h2 className="font-display text-heading leading-tight text-ink">
          {m.title}
        </h2>
        <p className="text-meta text-ink-muted">{subtitle}</p>
      </div>
    </div>
  )
}

const noticeColor = {
  child: 'bg-primary-soft',
  guardian: 'bg-guardian-soft',
} as const

/** 화면 맨 아래 연한 안내 띠. */
export function AgeNotice({ role }: { role: Role }) {
  return (
    <p
      className={`rounded-md px-4 py-3 text-center text-caption text-ink-muted ${noticeColor[role]}`}
    >
      {m.notice}
    </p>
  )
}
