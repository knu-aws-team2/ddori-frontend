import { Outlet } from 'react-router'

/*
 * 모든 화면을 감싸는 폰 프레임.
 * - 폰: 화면 전체 폭을 쓴다.
 * - 390px보다 넓은 화면(데스크톱): 가운데에 390px 폭으로 보이고, 바깥은 회색 배경이다.
 * - 좌우 여백 24px(px-gutter)은 여기서 한 번만 넣는다. 화면 코드에서는 좌우 여백을 넣지 않는다.
 *
 * fixed 요소(예: 화면 아래 TabBar)를 둘 때:
 *   fixed는 프레임이 아니라 브라우저 창 기준이라서, 그대로 두면 데스크톱에서 창 전체 폭으로 퍼진다.
 *   프레임과 같은 폭으로 가운데에 두려면 아래처럼 쓴다.
 *     <nav className="fixed inset-x-0 bottom-0 mx-auto w-full max-w-app px-gutter pb-4">...</nav>
 *   그리고 내용이 TabBar에 가리지 않게 탭 레이아웃의 콘텐츠 아래에 TabBar 높이만큼 padding-bottom을 준다.
 */
export function AppLayout() {
  return (
    <div className="min-h-dvh bg-surface-sunken">
      <div
        data-app-frame
        className="mx-auto min-h-dvh w-full max-w-app bg-surface px-gutter sm:shadow-raised"
      >
        <Outlet />
      </div>
    </div>
  )
}
