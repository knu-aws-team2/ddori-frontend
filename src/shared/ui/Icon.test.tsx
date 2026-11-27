import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Icon, type IconName } from '@/shared/ui/Icon'

describe('Icon', () => {
  it('label이 있으면 그 이름의 이미지로 읽힌다', () => {
    render(<Icon name="earthquake" label="지진" />)
    expect(screen.getByRole('img', { name: '지진' })).toBeInTheDocument()
  })

  it('label이 없으면 장식으로 보고 스크린 리더에서 숨긴다', () => {
    const { container } = render(<Icon name="home" />)
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
    expect(container.firstChild).toHaveAttribute('aria-hidden', 'true')
  })

  it('색은 className의 글자색을 따르고, size로 크기를 바꾼다', () => {
    render(<Icon name="fire" label="화재" size={18} className="text-danger" />)
    const icon = screen.getByRole('img', { name: '화재' })
    expect(icon).toHaveClass('bg-current', 'text-danger')
    expect(icon).toHaveStyle({ width: '18px', height: '18px' })
  })

  it('icons 폴더의 SVG 37개(Figma 27개 + 학습 탭 3개 + 관리자 6개 + 연결 코드 복사 1개)를 모두 이름으로 쓸 수 있다', () => {
    const names = Object.keys(
      import.meta.glob('/src/shared/assets/icons/*.svg'),
    ).map((path) => path.split('/').pop()!.replace('.svg', '') as IconName)
    expect(names).toHaveLength(37)
    for (const name of names) {
      const { unmount } = render(<Icon name={name} label={name} />)
      const icon = screen.getByRole('img', { name })
      expect(icon).toHaveAttribute('data-icon', name)
      // 맵에 없는 이름이면 url("undefined")가 된다
      expect(icon.getAttribute('style')).toContain('url("data:image/svg+xml')
      unmount()
    }
  })
})
