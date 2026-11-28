# AGENTS.md

frontend 레포에서 작업할 때 따르는 규칙이다.

공통 규칙(Git, 커밋, 이슈와 PR 흐름)은 [docs 레포의 AGENTS.md](https://github.com/knu-aws-team2/docs/blob/main/AGENTS.md)를 따른다. 작업 전에 먼저 읽는다. 여기에는 이 레포에만 해당하는 내용을 적는다.

## 레포 구성

- 기술 스택은 [ADR 0008](https://github.com/knu-aws-team2/docs/blob/main/decisions/0008-frontend-stack.md)을 따른다. 바꿀 때는 docs에 새 ADR을 먼저 만든다.
- 개발 환경은 [개발 가이드](DEVELOPMENT.md#개발-환경)에 있다. 바꿀 때는 개발 가이드도 같이 고친다.

## API

- API 타입은 backend Swagger(OpenAPI)에서 만든다. 응답 모양을 손으로 다시 정의하지 않는다.
- 필요한 API가 없거나 응답이 다르면 backend 레포에 이슈를 만든다. 그동안은 MSW 핸들러로 개발한다.
- API 클라이언트는 하나만 둔다. 컴포넌트에서 fetch를 직접 부르지 않는다.
- 요청은 같은 출처의 `/api` 로 보낸다.

## 폴더와 층

- `src/app`(진입, 라우터, Provider, 전역 스타일과 토큰, 에러 화면), `src/pages/<child|guardian|admin>`, `src/features`, `src/entities`, `src/shared`(api, ui, lib, test), `src/mocks`.
- 아래 층만 import한다. `shared` 는 아무것도 import하지 않는다.
- import는 `@/` 별칭을 쓴다.
- 폴더는 처음 쓸 때 만든다.

## 스크립트

- `dev`, `build`, `typecheck`, `lint`, `test`, `format` 이름은 바꾸지 않는다.
- 커밋 전에 `typecheck` → `lint` → `test` 순으로 돌린다. PR 전에는 `build` 까지 돌린다.

## 의존성

- ADR 0008 목록 밖의 런타임 의존성은 팀 확인 뒤에 추가한다.
- 버전은 정확히 고정한다. 주요 라이브러리 버전을 바꾸면 개발 가이드 표도 고친다.

## 서버 상태와 화면 상태

- 서버 상태는 TanStack Query로만 다룬다. queryKey는 기능별 팩토리로만 만든다.
- 화면마다 로딩, 빈, 오류, 오프라인 상태를 둔다.
- 개발 서버에서 `?scenario=<이름>` 으로 MSW 응답을 바꿔 상태를 확인한다(최소 `default`, `loading`, `empty`, `error`, `offline`). 이 장치는 API를 부르는 첫 화면 이슈에서 만든다.

## 인증, 개인정보, 푸시

- 토큰을 로그나 URL에 남기지 않는다. 역할에 맞지 않는 경로는 막는다.
- 아이 위치는 "도와줘요"나 재난 상황에서만 얻고 보내며, 위치 권한을 미리 묻지 않는다.
  - 예외: 대피소 탭에서는 아이가 "내 위치로 찾기"를 눌렀을 때 위치를 얻는다. 이 위치는 가까운 순으로 정렬하는 데 쓰고, 고른 대피소까지 가는 길을 받으려고 TMAP(SK) 보행자 경로 요청 본문에만 담아 보낸다. 우리 backend, URL, 로그, 저장소에는 남기지 않는다. 시연 기간에만 쓰고, 계속 운영하면 backend 가 대신 부르게 바꾼다(#86).
- Web Push 권한은 이유를 알 수 있는 사용자 동작 뒤에 묻는다. iOS는 홈 화면에 추가한 PWA에서만 푸시를 받는다고 안내한다.
- 설정값은 `VITE_*` 로 받고 `.env` 는 커밋하지 않는다.

## 테스트

- React Testing Library로 화면을 띄우고 role과 name으로 단언한다.
- MSW는 `onUnhandledFrame: 'error'` 로 두고, 실제 네트워크와 AWS를 부르지 않는다.
- 테스트 0개와 `skip` 은 실패로 본다.

## UI 문구

- 아이 화면의 문구와 훈련 문제(질문·보기·해설)는 **아이 기준**으로 쉬운 단어와 짧은 길이를 유지하고, 모바일 버튼·카드 UI에 깔끔하게 들어가도록 구성한다.
- UI에 노출되는 문구에는 중간점(`·`)과 em-dash(`—`)를 사용하지 않는다.
