/**
 * 레슨 인트로(LessonIntro)의 재난별 연출(TRAIN-02, #153). 1초 안에 한 번만 움직이고 끝나면 조각을 지운다.
 * 섹션이 4개로 정해져 있어서 연출도 4개다. 모르는 섹션 코드는 아무것도 하지 않는다.
 * 움직임을 줄이는 설정이면 부르지 않는다(canAnimate 는 부르는 쪽에서 본다).
 *
 * 조각의 색은 Tailwind 토큰 클래스로 칠한다. 클래스 이름은 Tailwind 가 찾을 수 있게 통째로 적는다.
 */

type Fx = (ctx: {
  /** 조각을 넣을 층. 배지 둘레를 덮는다 */
  layer: HTMLElement
  /** 배지 그림 */
  badge: HTMLElement
  /** 레슨 이름 글자들(한 글자씩 span) */
  letters: HTMLElement[]
  width: number
  height: number
}) => Animation[]

const rand = (min: number, max: number) => min + Math.random() * (max - min)

function piece(
  layer: HTMLElement,
  className: string,
  style: Partial<CSSStyleDeclaration>,
) {
  const el = document.createElement('span')
  el.className = `absolute ${className}`
  Object.assign(el.style, style)
  layer.appendChild(el)
  return el
}

const fill = { fill: 'both' } as const

/** 지진: 배지가 위아래로 덜컹이며 기울고, 양옆에 먼지가 일고, 레슨 이름 글자가 한 번 흔들린다. 오답 흔들림(좌우)과 다르게 세로와 회전으로 움직인다. */
const earthquake: Fx = ({ layer, badge, letters, width, height }) => {
  const list = [
    badge.animate(
      [
        { transform: 'none' },
        { transform: 'translate(-2px, -6px) rotate(-5deg)' },
        { transform: 'translate(3px, 3px) rotate(4deg)' },
        { transform: 'translate(-2px, -4px) rotate(-3deg)' },
        { transform: 'translate(2px, 2px) rotate(2deg)' },
        { transform: 'translate(0, -1px) rotate(-0.6deg)' },
        { transform: 'none' },
      ],
      { duration: 640, easing: 'ease-out' },
    ),
  ]
  for (const side of [-1, 1]) {
    const dust = piece(layer, 'size-6.5 rounded-full bg-earthquake/30', {
      left: `${width / 2 + side * 48 - 13}px`,
      top: `${height - 34}px`,
    })
    list.push(
      dust.animate(
        [
          { opacity: 0.8, transform: 'scale(0.4)' },
          {
            opacity: 0,
            transform: `translate(${side * 26}px, -6px) scale(1.4)`,
          },
        ],
        {
          ...fill,
          duration: 560,
          delay: 120,
          easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
        },
      ),
    )
  }
  letters.forEach((letter, i) =>
    list.push(
      letter.animate(
        [
          { transform: 'none' },
          { transform: 'translateY(-4px) rotate(-6deg)' },
          { transform: 'translateY(2px) rotate(5deg)' },
          { transform: 'translateY(-1px) rotate(-2deg)' },
          { transform: 'none' },
        ],
        { duration: 460, delay: i * 28, easing: 'ease-out' },
      ),
    ),
  )
  return list
}

/** 비와 물: 배지 둘레 작은 영역에만 빗줄기가 떨어지고 바닥에 물방울이 튄다. 층 밖으로는 넘치지 않는다(LessonIntro 가 잘라 낸다). */
const water: Fx = ({ layer, badge, width, height }) => {
  const list: Animation[] = []
  for (let i = 0; i < 16; i++) {
    const x = rand(width * 0.12, width * 0.88)
    const delay = rand(0, 650)
    const drop = piece(layer, 'top-0 h-3.5 w-[3px] rounded-full bg-water', {
      left: `${x}px`,
    })
    list.push(
      drop.animate(
        [
          { transform: 'translate(6px, -20px)', opacity: 0 },
          { opacity: 1, offset: 0.15 },
          {
            transform: `translate(-6px, ${height - 22}px)`,
            opacity: 1,
            offset: 0.92,
          },
          { transform: `translate(-6px, ${height - 16}px)`, opacity: 0 },
        ],
        {
          ...fill,
          duration: 520,
          delay,
          easing: 'cubic-bezier(0.45, 0, 1, 1)',
        },
      ),
    )
    if (i % 2 === 1) {
      const splash = piece(
        layer,
        'h-1 w-4 rounded-[50%] border-2 border-t-0 border-water',
        { left: `${x - 14}px`, top: `${height - 14}px` },
      )
      list.push(
        splash.animate(
          [
            { transform: 'scaleX(0.2)', opacity: 0 },
            { transform: 'scaleX(0.4)', opacity: 1, offset: 0.1 },
            { transform: 'scaleX(1.2)', opacity: 0 },
          ],
          { ...fill, duration: 320, delay: delay + 470, easing: 'ease-out' },
        ),
      )
    }
  }
  list.push(
    badge.animate(
      [
        { transform: 'none' },
        { transform: 'translateY(3px)', offset: 0.5 },
        { transform: 'none' },
      ],
      { duration: 900, delay: 200, easing: 'ease-in-out' },
    ),
  )
  return list
}

/** 불: 무섭지 않게 큰 불길 대신 작은 불씨가 올라가고, 배지가 한 번 따뜻하게 빛난다. */
const fire: Fx = ({ layer, badge, width, height }) => {
  const colors = ['bg-heat', 'bg-accent', 'bg-danger']
  const list: Animation[] = []
  for (let i = 0; i < 9; i++) {
    const size = rand(7, 11)
    const ember = piece(layer, `rounded-full ${colors[i % 3]}`, {
      width: `${size}px`,
      height: `${size}px`,
      left: `${width / 2 + rand(-46, 46)}px`,
      top: `${height * 0.62}px`,
    })
    list.push(
      ember.animate(
        [
          { transform: 'none', opacity: 0 },
          { opacity: 1, offset: 0.2 },
          {
            transform: `translate(${rand(-18, 18)}px, ${-rand(70, 110)}px) scale(0.3)`,
            opacity: 0,
          },
        ],
        {
          ...fill,
          duration: rand(720, 940),
          delay: rand(0, 320),
          // 곡선은 키프레임 전체에 걸린다. 센 ease-out 이면 불씨가 거의 바로 끝 위치에서 사라져 보이지 않는다
          easing: 'ease-out',
        },
      ),
    )
  }
  list.push(
    badge.animate(
      [
        { filter: 'drop-shadow(0 0 0 transparent)' },
        { filter: 'drop-shadow(0 0 14px var(--color-heat))', offset: 0.4 },
        { filter: 'drop-shadow(0 0 0 transparent)' },
      ],
      { duration: 1000, easing: 'ease-in-out' },
    ),
  )
  return list
}

/** 더위: 아지랑이 세 줄이 올라가고, 배지가 더위에 살짝 늘어졌다 돌아온다. */
const heat: Fx = ({ layer, badge, width, height }) => {
  const list: Animation[] = []
  ;[-50, 0, 50].forEach((dx, i) => {
    const wave = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    wave.setAttribute('viewBox', '0 0 30 60')
    wave.setAttribute('class', 'absolute h-15 w-7.5 text-heat')
    wave.style.left = `${width / 2 + dx - 15}px`
    wave.style.top = `${height * 0.25}px`
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    path.setAttribute('d', 'M15 58c-8-7 8-12 0-19s8-12 0-19 8-12 0-18')
    path.setAttribute('fill', 'none')
    path.setAttribute('stroke', 'currentColor')
    path.setAttribute('stroke-width', '3')
    path.setAttribute('stroke-linecap', 'round')
    wave.appendChild(path)
    layer.appendChild(wave)
    list.push(
      wave.animate(
        [
          { transform: 'translateY(16px)', opacity: 0 },
          { opacity: 0.85, offset: 0.35 },
          { transform: 'translateY(-34px)', opacity: 0 },
        ],
        {
          ...fill,
          duration: 980,
          delay: i * 150,
          easing: 'cubic-bezier(0.33, 1, 0.68, 1)',
        },
      ),
    )
  })
  list.push(
    badge.animate(
      [
        { transform: 'none' },
        { transform: 'scale(1.03, 0.95)', offset: 0.35 },
        { transform: 'scale(0.99, 1.02)', offset: 0.7 },
        { transform: 'none' },
      ],
      { duration: 820, delay: 120, easing: 'ease-in-out' },
    ),
  )
  return list
}

const effects: Record<string, Fx> = {
  EARTHQUAKE: earthquake,
  WATER: water,
  FIRE: fire,
  HEAT: heat,
}

/** 섹션 연출을 한 번 재생한다. 돌려준 함수를 부르면 바로 멈추고 조각을 지운다. */
export function playSectionFx(
  sectionCode: string,
  target: { layer: HTMLElement; badge: HTMLElement; letters: HTMLElement[] },
): () => void {
  const fx = Object.hasOwn(effects, sectionCode) ? effects[sectionCode] : null
  if (!fx) return () => {}
  const { layer } = target
  const animations = fx({
    ...target,
    width: layer.clientWidth,
    height: layer.clientHeight,
  })
  const clear = () => layer.replaceChildren()
  void Promise.all(animations.map((a) => a.finished.catch(() => {}))).then(
    clear,
  )
  return () => {
    animations.forEach((a) => a.cancel())
    clear()
  }
}
