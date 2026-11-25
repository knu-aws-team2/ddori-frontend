# frontend

DDORI(또리) 프론트엔드 레포다. 아이, 보호자, 관리자 화면을 PWA 하나로 만든다.

서비스 소개, 기능 목록, 기술 결정은 [docs 레포](https://github.com/knu-aws-team2/docs)에 있다.

- 무엇을 만드는지: [FEATURES.md](https://github.com/knu-aws-team2/docs/blob/main/FEATURES.md)
- 왜 PWA인지: [ADR 0006](https://github.com/knu-aws-team2/docs/blob/main/decisions/0006-client-pwa.md)
- 기술 스택: [ADR 0008](https://github.com/knu-aws-team2/docs/blob/main/decisions/0008-frontend-stack.md)

## 지금 상태

초기 세팅을 마쳤다. 역할별 빈 화면만 있다. 로그인, PWA, API 연결은 이후 이슈에서 한다.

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

| 경로        | 화면                                                   |
| ----------- | ------------------------------------------------------ |
| `/child`    | 아이                                                   |
| `/guardian` | 보호자                                                 |
| `/admin`    | 관리자                                                 |
| `/`         | 임시 링크 화면(로그인 이슈에서 역할별 이동으로 바뀐다) |

### 줄바꿈

`.gitattributes` 로 LF를 맞춘다.

## API

API 명세는 backend Swagger가 원본이다. backend를 로컬에서 실행한 뒤 http://localhost:8080/swagger-ui/index.html 에서 본다.

## 작업 방법

이 레포의 규칙은 [AGENTS.md](AGENTS.md)에 있다.
