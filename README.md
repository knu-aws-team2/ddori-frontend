# frontend

DDORI(또리) 프론트엔드 레포다. 아이, 보호자 화면을 PWA 하나로 만든다(관리자 화면은 이번 범위가 아니다).

서비스 소개, 기능 목록, 기술 결정은 [docs 레포](https://github.com/knu-aws-team2/docs)에 있다.

- 무엇을 만드는지: [FEATURES.md](https://github.com/knu-aws-team2/docs/blob/main/FEATURES.md)
- 왜 PWA인지: [ADR 0006](https://github.com/knu-aws-team2/docs/blob/main/decisions/0006-client-pwa.md)
- 기술 스택: [ADR 0008](https://github.com/knu-aws-team2/docs/blob/main/decisions/0008-frontend-stack.md)

## 지금 상태

초기 세팅을 마쳤다. 화면 경로마다 빈 화면만 있다. 로그인, 경로 보호, PWA, API 연결은 이후 이슈에서 한다.

## 개발 환경

| 항목                  | 버전·도구              |
| --------------------- | ---------------------- |
| Node.js               | 24 LTS (확인 v24.14.0) |
| 패키지 관리           | npm 11.x               |
| React                 | 19.3.1                 |
| React Router          | 8.5.2                  |
| TanStack Query        | 5.108.2                |
| Vite                  | 8.3.8                  |
| TypeScript            | 6.0.3                  |
| Tailwind CSS          | 4.3.5                  |
| Vitest                | 5.1.1                  |
| React Testing Library | 16.3.3                 |
| MSW                   | 3.0.7                  |
| ESLint                | 10.15.0                |
| Prettier              | 3.10.1                 |

버전은 정확히 고정한다(`.npmrc`). 바꾸면 이 표도 고친다.

TypeScript는 typescript-eslint가 7을 아직 지원하지 않아 6.x에 맞춘다.

### 명령

- `npm ci`: 잠금 파일 그대로 의존성을 설치한다.
- `npm run dev`: 개발 서버를 띄운다(http://localhost:5173).
- `npm run typecheck`: 타입을 검사한다.
- `npm run lint`: ESLint로 코드를 검사한다.
- `npm test`: Vitest로 테스트를 한 번 돌린다.
- `npm run build`: 타입 검사 뒤 운영용 빌드를 만든다.
- `npm run preview`: 빌드 결과를 로컬에서 확인한다.
- `npm run format`: Prettier로 코드를 정리한다.

### backend 연결

`/api` 요청은 `http://localhost:8080` 으로 프록시된다(경로는 그대로). API를 쓰는 화면은 backend를 먼저 띄운다.

### 화면 경로

화면 코드와 Figma nodeId는 [CLAUDE.md](CLAUDE.md)의 "화면 nodeId" 표에 있다. 지금은 모두 빈 화면이고 경로 보호는 없다.

| 경로                                 | 화면                                                               |
| ------------------------------------ | ------------------------------------------------------------------ |
| `/`                                  | S-01 시작. 개발용으로 아이, 보호자 화면 링크를 둔다.               |
| `/login`                             | S-02 보호자 로그인. `?role=child` 이면 S-03 아이 연결 코드 로그인. |
| `/signup`                            | S-04 보호자 회원가입                                               |
| `/signup/done`                       | S-05 가입 완료, 아이 연결 코드                                     |
| `/child`                             | K-01~K-04 아이 메인(알림 상태에 따라 한 화면)                      |
| `/child/learn`                       | K-05~K-07 학습                                                     |
| `/child/learn/sections/:sectionCode` | 재난 상세(배지 진행, 레슨 목록)                                    |
| `/child/learn/lessons/:lessonId`     | 레슨 풀이(탭바 없음)                                               |
| `/child/learn/ask`                   | 또또에게 묻기                                                      |
| `/child/shelter`                     | K-08 대피소                                                        |
| `/guardian`                          | P-01~P-04 보호자 메인(아이 상태에 따라 한 화면)                    |
| `/guardian/history`                  | P-05 기록                                                          |
| `/guardian/shelter`                  | 대피처(K-08과 같은 화면, 보호자 탭)                                |
| `/guardian/settings`                 | P-06 설정                                                          |

없는 경로는 404 화면, 화면에서 오류가 나면 오류 화면을 보여 준다. `/child`, `/guardian` 아래는 중첩 라우트라 탭 레이아웃과 경로 보호를 부모 라우트에 끼운다.

### MSW 시나리오

개발 서버를 `?scenario=<이름>`으로 열면 MSW가 `/api` 응답을 흉내 낸다. `scenario`가 없으면 MSW를 켜지 않고 실제 backend로 프록시된다. 모르는 이름이면 `default`로 켜고 콘솔에 알린다. 시나리오는 앱을 처음 열 때 주소에서 읽으므로, 화면을 옮겨 주소에서 `?scenario=`가 빠진 뒤 새로고침하면 MSW가 꺼진다.

| 이름      | 응답                                                               |
| --------- | ------------------------------------------------------------------ |
| `default` | 기본 목데이터. 아직 API 핸들러가 없다(API를 쓰는 이슈에서 넣는다). |
| `loading` | 모든 `/api` 요청이 끝나지 않는다.                                  |
| `empty`   | 목록 API가 빈 목록을 돌려준다. 지금은 `default`와 같다.            |
| `error`   | 모든 `/api` 요청이 `500`(`INTERNAL_ERROR`)이다.                    |
| `offline` | 모든 `/api` 요청이 네트워크 오류다.                                |

예: http://localhost:5173/child?scenario=loading

- 시나리오는 `src/mocks/scenarios.ts`, 기본 핸들러는 `src/mocks/handlers.ts`에 둔다. 시나리오를 더하면 이 표도 고친다.
- 테스트도 같은 핸들러로 시작하고, `server.use(...scenarios.error)`처럼 시나리오를 고른다. 처리하지 않은 요청은 오류로 본다(`onUnhandledFrame: 'error'`).
- `public/mockServiceWorker.js`는 `npx msw init public`이 만든 파일이라 손으로 고치지 않는다. `package.json`의 `msw.workerDirectory`가 있어 msw를 설치하거나 올리면 다시 만들어진다.
- 운영 빌드에는 MSW가 들어가지 않는다. MSW 코드는 개발 서버에서만 불러오고(`import.meta.env.DEV`), `dist`에 복사된 `mockServiceWorker.js`는 빌드 끝에 지운다(`vite.config.ts`).

### 줄바꿈

`.gitattributes` 로 LF를 맞춘다.

## API

API 명세는 backend Swagger가 원본이다. backend를 로컬에서 실행한 뒤 http://localhost:8080/swagger-ui/index.html 에서 본다.

## 작업 방법

이 레포의 규칙은 [AGENTS.md](AGENTS.md)에 있다.
