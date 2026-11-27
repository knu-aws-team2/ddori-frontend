import { http, type RequestHandler } from 'msw'
import { authenticate, type FieldError, problem } from '@/mocks/auth'

// backend README 의 "Web Push" 절과 같은 규칙으로 답한다.
// 구독은 endpoint 마다 하나이고, 같은 endpoint 를 다른 사람이 저장하면 주인이 바뀐다.

export const MOCK_VAPID_PUBLIC_KEY =
  'BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U'

type Owner = { role: 'CHILD' | 'GUARDIAN'; userId: number }

const subscriptions = new Map<string, Owner>()

export function mockPushSubscriptions(): ReadonlyMap<string, Owner> {
  return subscriptions
}

export function resetMockPush(): void {
  subscriptions.clear()
}

function decodeBase64Url(value: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) return null
  try {
    const base64 = value.replace(/-/g, '+').replace(/_/g, '/')
    const binary = atob(base64 + '='.repeat((4 - (base64.length % 4)) % 4))
    return Uint8Array.from(binary, (char) => char.charCodeAt(0))
  } catch {
    return null
  }
}

function validate(body: {
  endpoint?: unknown
  keys?: { p256dh?: unknown; auth?: unknown } | null
}): FieldError[] {
  const errors: FieldError[] = []
  if (
    typeof body.endpoint !== 'string' ||
    !body.endpoint.startsWith('https://')
  )
    errors.push({ field: 'endpoint', message: 'https 주소여야 해요.' })
  const p256dh =
    typeof body.keys?.p256dh === 'string'
      ? decodeBase64Url(body.keys.p256dh)
      : null
  if (!p256dh || p256dh.length !== 65 || p256dh[0] !== 0x04)
    errors.push({ field: 'keys.p256dh', message: '키 형식이 올바르지 않아요.' })
  const auth =
    typeof body.keys?.auth === 'string' ? decodeBase64Url(body.keys.auth) : null
  if (!auth || auth.length !== 16)
    errors.push({ field: 'keys.auth', message: '키 형식이 올바르지 않아요.' })
  return errors
}

const invalidInput = (errors: FieldError[]) =>
  problem(400, 'INVALID_INPUT', '입력값을 확인해 주세요.', { errors })

async function readBody(request: Request): Promise<Record<string, unknown>> {
  try {
    const body: unknown = await request.json()
    return typeof body === 'object' && body !== null
      ? (body as Record<string, unknown>)
      : {}
  } catch {
    return {}
  }
}

function owner(token: { sub: string; role: string }): Owner {
  return {
    role: token.role === 'GUARDIAN' ? 'GUARDIAN' : 'CHILD',
    userId: Number(token.sub),
  }
}

export const pushHandlers: RequestHandler[] = [
  http.get('/api/push/public-key', ({ request }) => {
    const auth = authenticate(request, ['CHILD', 'GUARDIAN'])
    if ('error' in auth) return auth.error
    return Response.json({ publicKey: MOCK_VAPID_PUBLIC_KEY })
  }),
  http.put('/api/push/subscriptions', async ({ request }) => {
    const auth = authenticate(request, ['CHILD', 'GUARDIAN'])
    if ('error' in auth) return auth.error
    const body = await readBody(request)
    const errors = validate(body as Parameters<typeof validate>[0])
    if (errors.length > 0) return invalidInput(errors)
    subscriptions.set(body.endpoint as string, owner(auth.token))
    return new Response(null, { status: 204 })
  }),
  http.delete('/api/push/subscriptions', async ({ request }) => {
    const auth = authenticate(request, ['CHILD', 'GUARDIAN'])
    if ('error' in auth) return auth.error
    const { endpoint } = await readBody(request)
    if (typeof endpoint !== 'string' || !endpoint.startsWith('https://'))
      return invalidInput([
        { field: 'endpoint', message: 'https 주소여야 해요.' },
      ])
    const current = subscriptions.get(endpoint)
    const me = owner(auth.token)
    if (current?.role === me.role && current.userId === me.userId)
      subscriptions.delete(endpoint)
    return new Response(null, { status: 204 })
  }),
]
