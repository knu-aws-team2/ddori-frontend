# 개발 가이드

DDORI(또리) 프론트엔드 레포다. 아이, 보호자 화면을 PWA 하나로 만든다(관리자 화면은 이번 범위가 아니다).

서비스 소개, 기능 목록, 기술 결정은 [docs 레포](https://github.com/knu-aws-team2/docs)에 있다.

- 무엇을 만드는지: [FEATURES.md](https://github.com/knu-aws-team2/docs/blob/main/FEATURES.md)
- 왜 PWA인지: [ADR 0006](https://github.com/knu-aws-team2/docs/blob/main/decisions/0006-client-pwa.md)
- 기술 스택: [ADR 0008](https://github.com/knu-aws-team2/docs/blob/main/decisions/0008-frontend-stack.md)

## 지금 상태

화면 경로마다 빈 화면이 있다. 로그인, 가입, 아이 등록, 연결 코드 API 연결과 세션, 경로 보호(#29), 아이 재난 알림 조회와 응답 저장 API, 훅(#30, #32), 보호자 실시간 상태(SSE) API와 훅(#33)이 들어왔고, 화면은 이후 이슈에서 채운다. PWA 설치와 Web Push 알림이 들어왔다(아래 "PWA와 Web Push").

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
| openapi-fetch         | 0.17.0                 |
| MapLibre GL JS        | 6.17.0                 |
| openapi-typescript    | 7.13.0                 |
| ESLint                | 10.15.0                |
| Prettier              | 3.10.1                 |
| vite-plugin-pwa       | 2.0.0                  |
| workbox               | 7.4.1                  |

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

화면 코드와 Figma nodeId는 [CLAUDE.md](../CLAUDE.md)의 "화면 nodeId" 표에 있다. 지금은 모두 빈 화면이다.

| 경로                                 | 화면                                                                                                         |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| `/`                                  | S-01 시작. 시작하기는 `/signup`, 로그인은 `/login` 으로 간다.                                                |
| `/login`                             | S-02 보호자 로그인. `?role=child` 이면 S-03 아이 연결 코드 로그인.                                           |
| `/signup`                            | S-04 보호자 회원가입                                                                                         |
| `/signup/done`                       | S-05 가입 완료, 아이 연결 코드                                                                               |
| `/child`                             | K-01~K-04 아이 메인(알림 상태에 따라 한 화면)                                                                |
| `/child/learn`                       | K-05~K-07 학습                                                                                               |
| `/child/learn/sections/:sectionCode` | 재난 상세(배지 진행, 레슨 목록)                                                                              |
| `/child/learn/lessons/:lessonId`     | 레슨 풀이(탭바 없음)                                                                                         |
| `/child/learn/ask`                   | 또또에게 묻기                                                                                                |
| `/child/shelter`                     | K-08 대피소                                                                                                  |
| `/child/settings`                    | 아이 설정(내 정보, 재난 알림 받기, 배지 현황, 로그아웃). 재난 중에는 레벨과 배지를 숨긴다. Figma에 없는 화면 |
| `/guardian`                          | P-01~P-04 보호자 메인(아이 상태에 따라 한 화면)                                                              |
| `/guardian/history`                  | P-05 기록                                                                                                    |
| `/guardian/shelter`                  | 대피소(K-08과 같은 화면, 보호자 탭)                                                                          |
| `/guardian/settings`                 | P-06 설정                                                                                                    |

없는 경로는 404 화면, 화면에서 오류가 나면 오류 화면을 보여 준다. `/child`, `/guardian` 아래는 중첩 라우트라 탭 레이아웃과 경로 보호를 부모 라우트에 끼운다.

### 경로 보호

경로 보호는 `src/app/guards.tsx`(`RequireRole`, `GuestOnly`)에 있다. 로그인 여부와 역할은 저장한 access token(JWT)의 `role`, `exp`로 판단한다. 권한은 backend가 다시 확인한다.

| 지금 상태       | `/`, `/login`, `/signup` | `/signup/done`   | `/guardian` 아래 | `/child` 아래       |
| --------------- | ------------------------ | ---------------- | ---------------- | ------------------- |
| 로그인하지 않음 | 그대로 보여 준다         | `/login`         | `/login`         | `/login?role=child` |
| 보호자로 로그인 | `/guardian`              | 그대로 보여 준다 | 그대로 보여 준다 | `/guardian`         |
| 아이로 로그인   | `/child`                 | `/child`         | `/child`         | 그대로 보여 준다    |

- 토큰이 만료되거나 API가 `401`(`UNAUTHORIZED`)을 줘 토큰이 지워지면 로그인하지 않은 것으로 본다. 화면에 있는 동안 바뀌어도 바로 로그인 화면으로 간다.
- `403`(`FORBIDDEN`)은 토큰을 두고 내 역할 화면으로 보낸다(`src/app/RootLayout.tsx`).
- 토큰이 바뀌면(로그인, 로그아웃, `401`, 다른 탭) 서버 상태 캐시를 비운다.
- 시작, 로그인, 가입 화면에서 로그인하거나 가입한 경우에는 `GuestOnly`가 보내지 않고 훅이 갈 곳을 정한다(가입하면 `/signup/done`).
- 토큰은 localStorage의 `ddori.accessToken`에 둔다. 연결 코드와 비밀번호는 화면 상태에만 두고 저장소, URL, 로그, Query 캐시에 남기지 않는다.

### MSW 시나리오

개발 서버를 `?scenario=<이름>`으로 열면 MSW가 `/api` 응답을 흉내 낸다. `scenario`가 없으면 MSW를 켜지 않고 실제 backend로 프록시된다. 모르는 이름이면 `default`로 켜고 콘솔에 알린다. 시나리오는 앱을 처음 열 때 주소에서 읽으므로, 화면을 옮겨 주소에서 `?scenario=`가 빠진 뒤 새로고침하면 MSW가 꺼진다.

| 이름                    | 응답                                                                                                                                                                                                                                                                                                                                                                        |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `default`               | 기본 목데이터. 인증, 아이 등록, 연결 코드, 내 정보, 지역 목록, 아이 재난 알림 목록과 상세, 아이 응답, 보호자 아이 상태와 실시간 스트림 API를 backend 규칙대로 흉내 낸다.                                                                                                                                                                                                    |
| `loading`               | 모든 `/api` 요청과 TMAP 보행자 경로 요청이 끝나지 않는다.                                                                                                                                                                                                                                                                                                                   |
| `empty`                 | 목록 API가 빈 목록을 돌려준다. 지역 목록(`/api/regions`), 아이 알림 목록(`/api/children/me/alerts`), 학습 섹션(`/api/children/me/training/sections`), 대피소 목록(`/api/children/me/shelters`), 보호자 아이 상태(`/api/guardians/me/alerts`)가 빈 배열이라 `/child`는 평상시(K-01)이고 학습 탭과 대피소 탭은 빈 상태다. `/guardian`은 대기(P-01)다.                         |
| `alert-failed`          | 아이의 가장 최근 알림이 쉬운 말 변환에 실패한(`FAILED`) 알림이다. 기본 문장만 있고 단어 풀이가 없다. 행동 카드는 `FAILED`여도 backend처럼 호우 묶음 4장이 있다.                                                                                                                                                                                                             |
| `alert-water`           | 아이의 가장 최근 알림이 변환이 끝난(`DONE`) 호우 알림이다. 행동 카드 4장(WATER 묶음, 호우, 홍수, 태풍, 산사태 공통)이 있다.                                                                                                                                                                                                                                                 |
| `alert-fire`            | 아이의 가장 최근 알림이 `DONE` 화재 알림이다. 행동 카드 4장(FIRE 묶음)이 있다.                                                                                                                                                                                                                                                                                              |
| `alert-heat`            | 아이의 가장 최근 알림이 `DONE` 폭염 알림이다. 행동 카드 4장(HEAT 묶음)이 있다.                                                                                                                                                                                                                                                                                              |
| `alert-no-cards`        | 아이의 가장 최근 알림이 `DONE` 미세먼지 알림이다. 묶음이 없는 종류라 행동 카드가 0장이다.                                                                                                                                                                                                                                                                                   |
| `alert-arrives`         | 아이 알림 목록이 첫 조회부터 12초 동안 비어 있다가, 그 뒤 응답 전 호우 알림(30번)이 생긴다. 목록을 10초마다 다시 부르므로 10초 때는 아직 비어 있고, `/child/shelter?scenario=alert-arrives` 처럼 홈이 아닌 화면에서 열면 약 20초 뒤에 홈으로 바뀐다. 다시 보려면 로그아웃하거나 localStorage `ddori.childAlertRedirected`를 지우고 새로고침한다(보낸 알림은 기록이 남는다). |
| `reply-not-found`       | 아이 응답(`PUT .../reply`)이 `404`(`ALERT_NOT_FOUND`)다. 목록과 상세는 `default`와 같다.                                                                                                                                                                                                                                                                                    |
| `voice-polly`           | 아이의 가장 최근 알림이 `DONE` 지진 알림(31번)이다. 음성 API(`GET .../voice`)가 소리 없는 MP3(`audio/mpeg`)를 돌려준다. 소리로 듣기 버튼을 누르면 서버 음성으로 읽는다.                                                                                                                                                                                                     |
| `voice-failed`          | `voice-polly`와 같은 지진 알림이고, 음성 API가 `502`(`VOICE_SYNTHESIS_FAILED`)다. 브라우저 음성(ko-KR)으로 읽는다.                                                                                                                                                                                                                                                          |
| `voice-slow`            | `voice-polly`와 같지만 음성 API가 3초 뒤에 답한다. 버튼의 준비 중 상태(스크린 리더 이름 "소리를 준비하고 있어요")를 본다.                                                                                                                                                                                                                                                   |
| `voice-unsupported`     | `voice-polly`와 같은 지진 알림이고, 음성 API가 `503`(`VOICE_UNAVAILABLE`)이며 브라우저 음성도 없는 가짜 환경이다. 소리로 듣기 버튼이 숨는다.                                                                                                                                                                                                                                |
| `hero-image-slow`       | `voice-polly`와 같은 지진 알림에서 시작하고, 재난 알림 또또 그림(`toto-evacuate`)이 3초 뒤에 온다. 그림을 다 받기 전에는 원만 보이고, 받으면 또또가 나타나는지 본다(#146).                                                                                                                                                                                                  |
| `guardian-live`         | 보호자 아이 상태 맨 위에 응답 전인 새 지진 알림이 있고(응답대기, P-02), 스트림을 열면 3초마다 응답 없음(재알림 1번), 괜찮아요(안전, P-03), 도와줘요(긴급, P-04, 위치 있음), 위치만 바뀜 이벤트가 온다. 다시 연결하면 처음부터 다시 보낸다.                                                                                                                                  |
| `guardian-unauthorized` | 보호자 아이 상태 조회와 실시간 스트림이 `401`(`UNAUTHORIZED`)이다. 토큰을 지우고 로그인 화면으로 간다.                                                                                                                                                                                                                                                                      |
| `admin-generate-failed` | 관리자 문제 후보 만들기(`POST /api/admin/training/question-candidates`)가 `502`(`QUESTION_GENERATION_FAILED`)다. 나머지는 `default`와 같다.                                                                                                                                                                                                                                 |
| `admin-save-rejected`   | 관리자 레슨 저장(`POST /api/admin/training/lessons`)이 `422`(`INVALID_QUESTION`)다. 두 번째 문제의 근거 원문을 찾지 못했다고 답한다.                                                                                                                                                                                                                                        |
| `push-granted`          | 알림 목록이 비어 두 홈이 평상시(카드가 보이는 상태)이고, 브라우저는 알림 권한을 이미 허락했고 구독도 되어 있다. 카드가 켜진 상태로 열린다.                                                                                                                                                                                                                                  |
| `push-denied`           | 알림 목록이 비어 두 홈이 평상시(카드가 보이는 상태)이고, 브라우저 탭에서 알림 권한을 막은 상태다. 아이 카드는 "어른에게 이 화면을 보여 주고 켜 달라고" 하라고, 보호자 카드는 "브라우저 주소창 옆 사이트 설정에서 알림을 허용해 주세요"라고 안내한다.                                                                                                                        |
| `push-denied-app`       | `push-denied` 와 같지만 홈 화면에 추가한 앱에서 막은 상태다. 보호자 카드는 "휴대폰 설정에서 또리 알림을 켜 주세요"라고 안내하고, 아이 카드는 `push-denied` 와 같다.                                                                                                                                                                                                         |
| `push-ios-browser`      | 알림 목록이 비어 두 홈이 평상시(카드가 보이는 상태)이고, iOS Safari 탭처럼 푸시를 받을 수 없는 환경이다. 카드가 홈 화면에 추가하라고 안내한다.                                                                                                                                                                                                                              |
| `push-unsupported`      | 알림 목록이 비어 두 홈이 평상시(카드가 보이는 상태)이고, 푸시를 지원하지 않는 브라우저다. 아이 카드도 "이 휴대폰에서는 알림이 오지 않아요"라는 경고로 보인다.                                                                                                                                                                                                               |
| `push-samsung`          | 알림 목록이 비어 두 홈이 평상시(카드가 보이는 상태)이고, 삼성 인터넷으로 설치한 PWA처럼 구독이 끝나지 않는 환경이다. 카드가 크롬으로 설치하라고 안내하고, 알림 켜기를 누르면 15초 뒤 다시 해 보기로 넘어간다.                                                                                                                                                               |
| `push-unavailable`      | 푸시 공개키 조회(`GET /api/push/public-key`)가 `503`(`PUSH_UNAVAILABLE`)이다. 알림 목록이 비어 두 홈이 평상시이고, 나머지는 `default`와 같다.                                                                                                                                                                                                                               |
| `push-error`            | 푸시 구독 저장(`PUT /api/push/subscriptions`)이 `500`(`INTERNAL_ERROR`)이다. 알림 목록이 비어 두 홈이 평상시이고, 나머지는 `default`와 같다.                                                                                                                                                                                                                                |
| `error`                 | 모든 `/api` 요청이 `500`(`INTERNAL_ERROR`)이다. TMAP 보행자 경로 요청도 `500`이다.                                                                                                                                                                                                                                                                                          |
| `offline`               | 모든 `/api` 요청과 TMAP 보행자 경로 요청이 네트워크 오류다.                                                                                                                                                                                                                                                                                                                 |

예: http://localhost:5173/child?scenario=loading

- `push-*` 시나리오는 `?scenario=`로 열면 `src/mocks/push-environment.ts`의 가짜 브라우저 환경(권한, 구독, iOS 여부)도 함께 쓴다. 푸시 화면은 `/child`, `/child/settings`, `/guardian`, `/guardian/settings`에서 본다.
- `voice-unsupported` 시나리오는 `src/mocks/voice-environment.ts`의 가짜 음성 환경(브라우저 음성 없음)도 함께 쓴다. 다른 시나리오는 실제 브라우저의 음성을 쓴다.
- 시나리오는 `src/mocks/scenarios.ts`, 기본 핸들러는 `src/mocks/handlers.ts`에 둔다. 시나리오를 더하면 이 표도 고친다.
- 목데이터는 `src/mocks/db.ts`의 메모리에 있고 새로고침하면 처음으로 돌아간다. 보호자 로그인은 가짜 계정 `guardian1`(비밀번호는 `db.ts`의 `mockGuardian`), 아이 로그인은 처음부터 발급해 둔 연결 코드 `024680`(10분, 한 번)으로 해 본다. 새로 가입하거나 아이를 등록해도 된다.
- 아이 재난 알림 목데이터는 `src/mocks/alerts.ts`에 있다. 김아이(`대구광역시 북구`)의 가장 최근 알림은 5번 지진 알림으로, 상세를 두 번 읽으면 변환 중(`PENDING`)에서 `DONE`이 되고 행동 카드 4장이 있다. 행동 카드는 backend와 같이 재난 종류로 묶음을 고른다(지진 4장, 호우, 홍수, 태풍, 산사태 4장, 화재 4장, 폭염 4장, 그 밖은 0장). 그 밖에 `DONE`(3번 호우), `FAILED`(2번 폭염), 단어 풀이 없는 `DONE`(7번 미세먼지), 받지 않는 다른 지역 알림(1번)과 7일 지난 알림(6번)이 있다.
- 보호자 아이 상태 목데이터는 `src/mocks/guardian-alerts.ts`에 있다. 김아이가 5번 지진에 도와줘요(위치 있음, 가장 최근이라 `/guardian`은 긴급), 3번 호우에 도와줘요(위치 없음), 8번 한파에 응답 전, 2번 폭염에 응답 없음(재알림 2번), 7번 미세먼지에 괜찮아요로 답한 값이다. 아이 쪽 목데이터와 따로 두어 아이 화면에서 응답해도 바뀌지 않는다. 스트림은 `connected`만 보내고 열어 둔다(`:ping`은 흉내 내지 않는다). `loading`, `error`, `offline`은 스트림과 조회에 같이 적용된다.
- 관리자 화면 목데이터는 `src/mocks/admin.ts`(계정 `admin`, 섹션과 레슨), `src/mocks/admin-training.ts`(추천 주제, 문제 후보, 레슨 저장)에 있다. 후보 만들기는 개발 서버에서 3초 기다린 뒤 지진 후보 묶음에서 돌려 가며 꺼내고, 5문제 이상 요청하면 객관식 하나를 검증에서 뺀 것으로 답한다.
- 테스트도 같은 핸들러로 시작하고, `server.use(...scenarios.error)`처럼 시나리오를 고른다. 처리하지 않은 요청은 오류로 본다(`onUnhandledFrame: 'error'`).
- `public/mockServiceWorker.js`는 `npx msw init public`이 만든 파일이라 손으로 고치지 않는다. `package.json`의 `msw.workerDirectory`가 있어 msw를 설치하거나 올리면 다시 만들어진다.
- 운영 빌드에는 MSW가 들어가지 않는다. MSW 코드는 개발 서버에서만 불러오고(`import.meta.env.DEV`), `dist`에 복사된 `mockServiceWorker.js`는 빌드 끝에 지운다(`vite.config.ts`).

### 대피소 지도

대피소 탭(`/child/shelter`)의 지도는 MapLibre GL JS(`maplibre-gl`)로 그린다(`src/features/shelters/ui/ShelterMap.tsx`).

- 스타일은 `VITE_MAP_STYLE_URL`로 바꾼다. 값이 있으면 그 스타일 URL을 그대로 쓴다(나중에 Amazon Location 스타일 URL과 키). 값이 없으면 오픈스트리트맵 래스터 타일(`https://tile.openstreetmap.org/{z}/{x}/{y}.png`) 스타일을 코드로 만든다(`src/features/shelters/map-style.ts`). `.env`는 커밋하지 않으니 필요하면 각자 `.env.local`에 둔다.
  ```
  VITE_MAP_STYLE_URL=https://maps.geo.<리전>.amazonaws.com/v2/styles/Standard/descriptor?key=<API 키>
  ```
- 오픈스트리트맵 타일은 키가 없는 동안 쓰는 개발, 데모용이다. 지도 오른쪽 아래에 출처(© OpenStreetMap contributors)를 꼭 보여 준다. 운영에서는 Amazon Location 스타일로 바꾼다.
- 고른 대피소 핀은 크고 빨갛게, 나머지는 초록 핀으로 그린다. 내 위치를 찾았으면 파란 점을 더한다. 처음과 내 위치를 찾은 뒤에는 5곳(과 내 위치)이 다 보이게 맞추고, 카드를 고르면 그 대피소로 부드럽게 옮겨 간다. 핀을 누르면 카드를 고른 것과 같다.
- 지도는 보조 수단이다. 같은 정보와 고르기는 목록에 늘 있고, 지도 아래에 가는 길 안내 글과 카카오맵 링크가 있다.
- `maplibre-gl`과 그 CSS는 대피소 탭에서만 늦게 불러온다(`React.lazy`, 별도 청크). 불러오는 동안과 지도를 못 쓸 때(WebGL2 없음, 첫 화면을 그리기 전 스타일이나 타일 실패, 지도 코드 받기 실패, WebGL 끊김)는 지도 자리 그림(`MapPlaceholder`)을 그대로 보여 준다.
- 개인정보: 내 위치는 화면 안 지도에만 그리고 URL, 로그, 저장소에 남기지 않는다. 타일 요청에는 화면에 보이는 지도 범위의 타일 번호(z/x/y)만 들어가고 내 위치 좌표는 들어가지 않는다. 다만 내 위치를 켜면 그 주변이 화면에 들어오므로 타일 서버는 대략 어느 동네 지도를 봤는지 알 수 있다. 같은 이유로 지도 오류는 콘솔에 남기지 않는다.
- 테스트는 jsdom에 WebGL이 없어 `maplibre-gl`을 `vi.mock`으로 흉내 내고(`src/pages/child/ChildShelterPage.map.test.tsx`), 타일 서버에는 요청하지 않는다.

### 대피소 가는 길 (TMAP 보행자 경로)

대피소 탭은 내 위치에서 고른 대피소까지 걸어가는 길을 지도에 그리고, 지도 아래에 걸리는 시간과 거리를 보여 준다(#86).

- 길은 TMAP(SK open API) 보행자 경로(`POST https://apis.openapi.sk.com/tmap/routes/pedestrian?version=1&format=json`)로 받는다. 백엔드 API가 아니라 `src/shared/api` 클라이언트를 쓰지 않고 `src/features/shelters/walking-route.ts`의 `fetchWalkingRoute`가 부른다. 응답(GeoJSON)은 모양을 검사하고 `LineString` 좌표를 이어 길을 만든다. 거리와 시간은 첫 feature의 `totalDistance`(m), `totalTime`(초)이다.
- TanStack Query로 부르고(queryKey는 `walkingRouteKeys`, 좌표는 소수 5자리로 반올림), 5초 안에 답이 없으면 끊는다. 네트워크 오류와 5xx만 한 번 다시 부르고, 401, 400 같은 오류는 다시 부르지 않는다. 아이가 "내 위치로 찾기"로 위치를 얻은 뒤, 대피소를 골랐을 때만 부른다. 다른 대피소를 고르면 새로 부른다.
- 길을 받으면 흰 테두리를 두른 초록 선(`primary-strong`, 굵기 5)으로 그리고, 내 위치와 대피소와 길이 다 보이게 맞춘다. 지도 아래에는 "걸어서 N분, N m"를 크게 쓴다.
- 키가 없거나 요청이 실패하거나 시간이 지나면 내 위치와 대피소를 잇는 점선 직선을 그리고 `<방향>쪽으로 약 N m, 걸어서 약 N분`(8방향, 분당 67m 어림)과 "실제 길은 다를 수 있어요"를 쓴다. 내 위치가 없으면 선을 그리지 않고 "내 위치로 찾기를 누르면 가는 길을 보여 줘요"를 쓰고, 위치 권한이 꺼져 있으면 카카오맵에서 길을 볼 수 있다고 쓴다.
- 카카오맵 링크("카카오맵에서 자세히 보기", 새 창)는 지도 아래 작은 보조 링크로 둔다. 링크에는 대피소 이름과 좌표만 넣는다.

키는 `VITE_TMAP_APP_KEY`로 받는다. SK open API(https://openapi.sk.com)에서 TMAP 앱 키를 받아 넣는다. `.env`는 커밋하지 않는다.

- 개발: 각자 `.env.local`에 둔다. 키가 없으면 경로를 부르지 않고 직선 안내만 보여 준다.
  ```
  VITE_TMAP_APP_KEY=<TMAP 앱 키>
  ```
- 배포: 빌드할 때 환경 변수로 넘긴다(예: CI나 배포 환경의 `VITE_TMAP_APP_KEY`). `VITE_*` 값은 빌드 결과(JS)에 그대로 들어가 누구나 볼 수 있으므로, 키의 사용량 한도와 허용 설정은 SK open API 콘솔에서 관리한다. 키를 정말 숨기려면 backend가 대신 TMAP을 부르게 바꿔야 한다. backend 작업이 생기므로 시연 뒤에 한다.
- `?scenario=`로 MSW를 켜면 TMAP 요청도 MSW가 받는다(`src/mocks/tmap.ts`, 작은 ㄱ자 길). 이때는 아무 값이나 키로 넣어도 된다(예: `VITE_TMAP_APP_KEY=mock`). `loading`은 끝나지 않고, `error`는 500, `offline`은 네트워크 오류라 직선 안내가 된다.
- 실제 TMAP 길을 보려면 `?scenario=default&tmap=real`로 연다. 로그인과 대피소 목록은 MSW가 흉내 내고, TMAP 보행자 경로 요청만 실제 TMAP 서버로 간다(`.env.local`에 실제 키가 있어야 한다). 개발 서버에서만 쓰고, 요청마다 키 사용량이 쌓이므로 짧게 시험한다.
- 테스트는 키를 `vi.stubEnv`로 넣고 MSW 핸들러로 받으며, 실제 TMAP 서버에는 요청하지 않는다.

개인정보: 경로 요청 본문에는 아이의 현재 위치(출발지 좌표)가 들어가 TMAP(SK) 서버로 간다. 그래서 위치 권한을 미리 묻지 않고, 아이가 "내 위치로 찾기"를 눌러 위치를 켠 뒤에만 보낸다. 좌표는 요청 본문에만 담고 URL, 로그, 저장소에 남기지 않는다. 앱 키도 헤더에만 담고 로그나 오류 글에 넣지 않는다.

### PWA와 Web Push

- 서비스 워커(`/sw.js`)는 운영 빌드에서만 등록한다. 개발 서버(`npm run dev`)에서는 등록하지 않고, 테스트에서는 플러그인도 끈다. 로컬에서 설치와 푸시를 보려면 `npm run build && npm run preview`로 연다(localhost는 보안 컨텍스트로 취급된다). 등록은 창의 load 이벤트 뒤에 한다(`src/app/register-service-worker.ts`).
- 서비스 워커는 앱 파일(js, css, html, svg, 매니페스트, 아이콘)을 미리 저장하고, `/api/`가 아닌 화면 이동에는 `index.html`을 준다. 실행 중 캐시는 없다. 일러스트 PNG(`assets/*.png`), 관리자 화면 묶음(`assets/Admin*.js`), `mockServiceWorker.js`는 미리 저장하지 않는다. 해시 이름이라 HTTP 캐시로 충분하고, 미리 저장할 양이 작아야 서비스 워커가 빨리 켜진다. 대신 재난 알림 화면 그림(`toto-evacuate`, `toto-cheer`, 응답 버튼 그림)은 아이 화면(`/child`)에 들어올 때 미리 받아 둔다. 알림이 뜨는 순간에 처음 받으면 또또가 비어 보이거나 위쪽부터 그려지기 때문이다(#146). 히어로 카드 그림은 다 받은 뒤에 나타난다.
- 아이콘은 `public/icons/`에 있고 마스코트 이미지로 만들었다. 디자인 파일에서 내보낸 PNG로 같은 이름에 덮어쓰면 된다.
- 업데이트는 새 서비스 워커가 `skipWaiting`으로 바로 켜지고 열린 화면을 이어받는다. 강제 새로고침은 하지 않는다. 열려 있는 화면은 다음에 이동하거나 새로고침할 때 새 파일을 받는다.
- 배포(`.github/workflows/deploy.yml`)는 assets, 나머지 파일, manifest, `index.html`, `sw.js` 순서로 올린 뒤 `/index.html`, `/sw.js`, `/manifest.webmanifest` 캐시를 무효화한다. `sw.js`를 맨 마지막에 올리는 이유는, 새 서비스 워커가 먼저 올라가면 아직 옛 `index.html`을 미리 저장하고 그 뒤에 새 `index.html`과 어긋날 수 있어서다.

#### 알림 구독

- 아이 홈과 보호자 홈이 평상시일 때와 보호자 설정 화면에 "재난 알림 받기" 카드가 있다. 카드를 눌러야 권한을 묻고 구독한다. 관리자는 구독하지 않는다.
- 화면이 다시 보이면(휴대폰이나 브라우저 설정에 다녀오면) 권한을 다시 읽는다(#121). 거절했다가 설정에서 허용하고 돌아오면 `usePushSync`가 구독을 다시 등록하고(브라우저는 권한을 끄면 구독을 지운다), 카드에는 "알림 켜기" 버튼이 다시 나온다. 누르면 권한 창 없이 그 구독을 쓴다. 허용해 둔 권한을 끄고 돌아오면 거절 안내로 바뀐다. 켜는 중에는 그 흐름의 결과를 따른다. 화면이 보이는 채로(데스크톱 주소창 자물쇠 등) 권한을 바꾸면 다음에 다시 보일 때 반영된다.
- 이미 권한을 허락한 기기는 로그인할 때마다 구독을 다시 등록한다(`RootLayout`의 `usePushSync`). 서버가 구독을 잃어도 다음 로그인에 복구된다.
- 로그아웃은 로그아웃 전 토큰으로 구독 삭제(`DELETE`)를 보낸다. 실패하면 브라우저 구독을 직접 끊는다. 그 사이 다른 사람이 로그인했으면 끊지 않는다.
- 앱이 열려 있을 때 푸시가 오면 아이와 보호자의 알림 목록을 다시 불러온다(`usePushMessages`). 닫혀 있으면 서비스 워커가 알림을 띄우고, 본문을 읽을 수 없으면 "새 알림이 왔어요."를 보여 준다. 알림을 누르면 열린 창을 앞으로 가져오고, 없으면 새로 연다.
- iOS는 홈 화면에 추가한 PWA(16.4 이상)에서만 푸시를 받는다. Safari 탭에서는 카드가 홈 화면에 추가하라고 안내한다.
- 푸시 본문 타입은 OpenAPI에 없어서 `src/entities/push/payload.ts`에 손으로 적었다. backend가 본문을 바꾸면 여기도 고친다.
- 공개키와 구독 API(`/api/push/...`)는 `src/shared/api`의 클라이언트로 부른다. 아이 위치는 푸시와 상관없이 "도와줘요"나 재난 때만 보낸다.

#### 서비스 워커를 끄는 절차

서비스 워커 때문에 문제가 생기면 `vite.config.ts`의 `VitePWA` 옵션에 `selfDestroying: true`를 넣고 다시 배포한다. 설치된 기기의 서비스 워커가 스스로 해제되고 저장한 파일도 지운다. 원인을 고친 뒤 옵션을 빼고 다시 배포한다.

### 줄바꿈

`.gitattributes` 로 LF를 맞춘다.

## API

API 명세는 backend Swagger가 원본이다. backend를 로컬에서 실행한 뒤 http://localhost:8080/swagger-ui/index.html 에서 본다.

- API 타입(`src/shared/api/schema.d.ts`)은 손으로 고치지 않는다. 로컬 backend를 띄운 뒤 `npm run api:types`로 다시 만든다(openapi-typescript가 http://localhost:8080/v3/api-docs 를 읽는다).
- API는 `src/shared/api/client.ts`의 `apiClient`(openapi-fetch) 하나로 부르고, `callApi`로 감싸 실패를 `ApiError`(`kind`, `status`, `code`, `fieldErrors`)로 받는다. `/api/auth/**` 밖의 요청에는 토큰을 `Authorization: Bearer`로 붙인다.
- 조회는 4xx면 다시 시도하지 않고 바로 오류를 보여 준다(`src/shared/lib/query-client.ts`).
- 보호자 실시간 스트림(SSE)만 `src/shared/api/event-stream.ts`에서 `fetch`로 연다. `EventSource`는 `Authorization` 헤더를 붙일 수 없기 때문이다. 토큰 첨부와 `401` 처리는 `client.ts`의 `attachAccessToken`, `forgetRejectedToken`을 같이 쓰고, 경로는 같은 출처의 `/api`(상대 경로)만 쓴다. 토큰은 URL에 넣지 않는다.
- 명세에 SSE 이벤트 본문 스키마가 없어서 이벤트 모양(`reply-changed`, `no-response`)은 backend README를 따라 `src/entities/alert/guardian-events.ts`에 손으로 적고, 받은 값을 검사한 뒤 쓴다.

### 아이 재난 알림

`/child` 한 화면이 평상시(K-01)와 알림(K-02~K-04)을 오간다. 화면은 `useCurrentChildAlert`(`src/features/child-alerts/use-current-child-alert.ts`) 하나로 지금 보여 줄 알림, 그 상세, 응답 상태를 받는다.

지금 보여 줄 알림은 이렇게 고른다(`src/entities/alert/latest.ts`, `src/features/child-alerts/current-alert.ts`).

1. 목록(`GET /api/children/me/alerts`, 최근 7일, 내 지역)에서 받은 시각(`issuedAt`)이 가장 늦은 알림 하나만 본다. 그보다 앞선 알림은 응답하지 않았어도 보지 않는다.
2. 그 알림에 아직 응답하지 않았으면(상세의 `myReply`가 `null`) 알림 화면을 보여 준다. 응답할 때까지, 목록에서 빠질 때(7일)까지 계속 보여 준다.
3. 응답했으면 응답 시각(`respondedAt`)부터 30분(`REPLIED_ALERT_HOLD_MS`) 동안 응답 뒤 화면(K-03, K-04)을 보여 주고, 지나면 평상시다. 화면을 열어 둔 채로도 바뀐다. "괜찮아요"(K-04) 화면에서 "다 봤어요"를 누르면 30분을 기다리지 않고 바로 평상시로 돌아간다.
4. 목록이 비었거나 상세가 `404`(`ALERT_NOT_FOUND`)면 평상시다. 상세를 다른 이유로 못 불러오면 응답 여부를 몰라도 목록 값으로 알림 화면을 보여 준다.

새 재난 알림이 오면 아이가 어느 화면에 있든 홈(알림 화면)으로 한 번 보낸다(`ChildLayout`, `useNewAlertRedirect`, `src/features/child-alerts/alert-redirect.ts`).

- 가장 최근 알림에 응답하지 않았을 때, 그 알림을 아직 홈으로 보낸 적이 없으면 `/child`로 바꿔 보낸다(뒤로 가기에 남기지 않는다). 앱을 열었을 때 이미 있던 응답 전 알림도 한 번 보낸다.
- 보낸 알림(홈에서 본 알림 포함)은 id 하나를 localStorage(`ddori.childAlertRedirected`)에 남긴다. 홈에서 대피소 탭 등으로 가도 다시 끌려오지 않고, 새로고침해도 마찬가지다. 토큰이 바뀌면 지운다.
- 응답한 알림(SAFE, HELP)이거나 상세가 `404`(`ALERT_NOT_FOUND`)면 보내지 않는다. 목록을 못 불러오면(로딩, 오류, 오프라인) 보내지 않고, 상세만 오류로 못 불러오면 응답 여부를 몰라 보낸다. 상세를 부르기 전에 연결이 끊기면(오프라인) 홈도 알림을 그리지 못하므로 연결될 때까지 기다렸다가 보낸다.
- 대피소 탭은 막지 않는다. 홈으로 한 번 간 뒤에는 자유롭게 오갈 수 있다.
- 개발 서버의 `?locked=0`이면 이 이동도 건너뛴다.

학습 탭(`/child/learn`, 재난 상세, 레슨 풀이)은 같은 알림을 보고 재난 중이면 잠금 카드(K-07) 대신 홈으로 바꿔 보낸다(`useLearningLock`, `src/features/training/learning-lock.ts`). 이미 홈으로 보낸 알림이어도 학습 화면은 다시 열면 홈으로 보낸다. 또또에게 묻기(`/child/learn/ask`)는 학습 탭 안에 있어 재난 중에는 학습 탭으로 들어갈 수 없으니 입구가 막힌다(주소로 바로 열면 새 알림이 없는 한 머문다).

- 가장 최근 알림에 응답하지 않았으면 잠근다.
- 잠긴 동안 아이 탭바의 학습 탭 아이콘에 자물쇠를 붙이고, 스크린 리더에는 "학습, 재난 중이라 잠겨 있어요"로 읽힌다(`ChildTabLayout`). 누르면 그대로 홈으로 보낸다. 확인하는 동안(loading)은 붙이지 않는다.
- "괜찮아요"로 응답하면 바로 푼다. "도와줘요"로 응답하면 홈과 같이 30분(`REPLIED_ALERT_HOLD_MS`) 동안 잠그고, 지나면 화면을 열어 둔 채로도 푼다.
- 목록이 비었거나 상세가 `404`(`ALERT_NOT_FOUND`)면 잠그지 않는다. 상세를 다른 이유로 못 불러오면 응답 여부를 몰라 잠근다.
- 목록과 상세를 처음 불러오는 동안(재시도 포함)은 훈련을 그리지 않고 자리만 잡는다. 목록을 재시도까지 모두 못 불러왔으면(오류, 오프라인) 잠그지 않고 각 화면의 오류, 오프라인 안내를 보여 준다.
- 개발 서버에서는 `?locked=1`(강제 잠금, 홈으로 보냄), `?locked=0`(강제 해제)으로 바로 확인할 수 있다.
- 아이 설정(`/child/settings`)도 같은 기준으로 재난 중에는 헤더 레벨 배지, 내 정보의 레벨 행, 내 배지 칸을 숨긴다(#120). 확인하는 동안에도 보이지 않는다. 설정 화면은 홈으로 보내지 않으며, `?locked=1`로도 확인할 수 있다.

| 값                                      | 내용                                                                                                                                                                                                                                                                                                                                                                  |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `mode`                                  | `loading`, `error`(목록을 한 번도 못 불러옴), `idle`(K-01), `alert`(K-02~K-04)                                                                                                                                                                                                                                                                                        |
| `alert`                                 | `mode`가 `alert`일 때 보여 줄 알림. 상세를 불러왔으면 상세 값이다.                                                                                                                                                                                                                                                                                                    |
| `actionCards`                           | 행동 카드를 `step` 순서로 정리한 값. 진행 상태는 `useActionCards`가 메모리에만 두고(화면을 닫거나 새로고침하면 처음부터), 알림 id와 카드 문구가 같은 동안 유지한다. 둘 중 하나가 바뀌면 처음으로 돌아가고 되돌아오지 않는다. 카드가 0장이면 `allDone`은 false다. #21은 `useActionCards(current.alert?.id ?? null, current.actionCards)`를 부르고 `StepCard`로 그린다. |
| `conversion`                            | `converting`(변환 중, 기본 문장), `gaveUp`(다시 부르기를 멈춤), `justConverted`(보는 중에 `DONE`이 됨)                                                                                                                                                                                                                                                                |
| `reply.view.kind`                       | `none`, `saving`, `safe`(K-04), `help`, `helpLocating`, `helpLocationFailed`(K-03), `error`. 문구는 `replyViewMessage(view)`로 받는다.                                                                                                                                                                                                                                |
| `reply.press`, `retry`, `retryLocation` | 응답 보내기, 못 보낸 응답 다시 보내기, 위치 다시 보내기                                                                                                                                                                                                                                                                                                               |
| `problem`                               | 다시 부르지 못함(`error`, `offline`). 전에 받은 값은 그대로 둔다.                                                                                                                                                                                                                                                                                                     |

- 목록은 화면이 보이는 동안 10초마다 다시 부르고, 백그라운드 탭에서는 멈추고, 돌아오면 바로 부른다. 변환 중(`PENDING`)인 상세는 3초마다 최대 10번 다시 부르고, 백그라운드 탭에서는 멈춘다. `401`, `403`이면 둘 다 멈춘다.
- 응답은 누른 순서대로 하나씩 보낸다. 같은 값을 보내는 중이거나 이미 저장된 값을 다시 누르면 보내지 않는다. 자동으로 다시 보내지 않고, 15초가 지나면 끊고 다시 보내기를 보여 준다.
- 위치는 "도와줘요"를 누를 때만 찾는다(권한도 이때 묻는다). "도와줘요"를 먼저 보내고, 위치를 찾으면 붙여 다시 보낸다. 위치를 못 찾거나 못 보내도 "도와줘요"는 저장된 채로 두고 위치만 못 보냈다고 알린다. 찾는 사이 "괜찮아요"를 누르거나 다른 알림으로 바뀌면 찾은 위치는 버린다.
- 위치는 보내는 요청에만 담는다. 로그, URL, localStorage, Query 캐시에 남기지 않고, 상세의 `myReply`에서도 위치를 뺀다.

#### 음성 읽어 주기

- 알림 화면(K-02)과 "도와줘요" 뒤 화면(K-03)의 빨강 카드에서 그림 오른쪽 아래, 쉬운 말 문장 바로 위에 스피커 버튼이 있다. 카드에서 떠 보이는 흰 원형 버튼(48px)이고 누르면 내려앉는다. 스크린 리더 이름은 "소리로 듣기"다. 누르면 쉬운 말 문장을 읽어 주고, 읽는 중에 다시 누르면 처음부터 다시 읽는다. 멈춤 버튼은 없다.
- 읽는 동안에는 스피커의 소리 물결 두 줄이 안쪽부터 차례로 진해지고, 음성을 준비하는 동안에는 옅게 천천히 깜빡인다. 움직임 줄이기 설정이면 물결이 멈춘다(#160).
- 서버 음성(Polly, `GET /api/children/me/alerts/{alertId}/voice`)을 먼저 쓴다. 서버가 음성을 못 만들거나(`503`, `502`, `500` 등) 네트워크로 실패하면 브라우저 음성(`speechSynthesis`, ko-KR)으로 같은 문장을 읽는다.
- 알림이 없거나 볼 수 없으면(`404`, `403`, `401`) 버튼을 숨긴다. 서버 음성도 브라우저 음성도 안 될 때도 숨긴다.
- 음성을 받는 중에 누르면, 누른 자리에서 소리 없는 빈 발화를 한 번 읽어 둔다. 응답이 온 뒤 브라우저 음성으로 읽을 때 iOS가 막지 않게 하려는 것이다.
- 알림이 떠도 저절로 읽지 않는다. 아이가 버튼을 눌렀을 때만 소리가 난다.
- 소리가 안 나면 iOS의 무음 스위치(벨소리 스위치)와 기기 볼륨을 확인한다.
- 개발 서버에서는 `?scenario=voice-polly`, `voice-failed`, `voice-slow`, `voice-unsupported`로 상태를 하나씩 본다.

### 보호자 실시간 상태

`/guardian` 한 화면이 대기(P-01), 응답대기(P-02), 안전(P-03), 긴급(P-04)을 오간다. 화면은 `useGuardianStatus`(`src/features/guardian-alerts/use-guardian-status.ts`) 하나로 지금 보여 줄 StatusCard, 아이별 상태, 도와줘요 위치, 최근 기록, 연결 상태를 받는다.

StatusCard는 이렇게 고른다(`src/features/guardian-alerts/child-state.ts`의 `cardKindOf`).

1. 보호자 알림 목록(`GET /api/guardians/me/alerts`, 최근 7일)에서 받은 시각(`issuedAt`)이 가장 늦은 알림 하나만 본다. 그보다 앞선 알림은 카드에 쓰지 않는다.
2. 그 알림의 아이마다 상태를 정한다. `reply`가 있으면 응답(괜찮아요, 도와줘요), 없고 `noResponseSince`가 있으면 응답 없음, 둘 다 없으면 응답 전이다.
3. 알림이 없으면(맞춰 볼 아이가 없어도) 대기다.
4. 한 아이라도 도와줘요면 긴급이다. 다른 아이가 응답 전이거나 괜찮아요여도 긴급이 먼저다.
5. 모든 아이가 괜찮아요면 안전이다. 마지막 응답 시각부터 30분(`REPLIED_ALERT_HOLD_MS`)이 지나거나 "확인했어요"를 누르면 대기(P-01)로 돌아간다. 화면을 열어 둔 채로도 바뀌고, 새 알림이 오거나 아이가 도와줘요로 바꾸면 다시 현황 화면을 보여 준다.
6. 그 밖(응답 전이나 응답 없음인 아이가 있음)은 응답대기다.

| 값                  | 내용                                                                                                                       |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `mode`              | `loading`, `error`(한 번도 못 받음), `idle`(대기), `waiting`(응답대기), `safe`(안전), `emergency`(긴급)                    |
| `card`              | StatusCard 제목과 설명(`cardText`). `loading`, `error`면 `null`                                                            |
| `alert`, `children` | 카드에 쓴 가장 최근 알림과 그 아이별 상태. 상태 글은 `childStateLabel(state)`                                              |
| `helpLocations`     | 도와줘요라고 답한 아이와 위치(못 받았으면 `null`). 글은 `helpLocationText(help)`                                           |
| `records`           | 최근 기록. 알림 수신, 아이 응답, 응답 없음(재알림)을 최신순으로. 글은 `recordText(record)`. 새 API 없이 받은 값으로 만든다 |
| `connection`        | `connecting`, `open`, `reconnecting`, `stopped`. 안내 글은 `connectionNotice`                                              |
| `problem`           | 다시 받지 못함(`error`, `offline`). 전에 받은 값은 그대로 둔다                                                             |
| `announcement`      | 스트림으로 바뀐 상태. 글은 `announcementText`. 같은 응답을 다시 받으면 바뀌지 않는다                                       |
| `retry`             | 연결돼 있으면 조회를 다시 부르고, 아니면 재연결을 기다리지 않고 스트림을 다시 연다                                         |

- 실시간 갱신은 `GET /api/guardians/me/events`(SSE)다. 스트림을 먼저 열고 `connected`를 받은 뒤 초기 조회를 부른다. 다시 연결할 때도 `connected` 뒤에 다시 부른다.
- 이벤트(`reply-changed`, `no-response`)는 Query 캐시의 그 (알림, 아이)에 합친다(`merge.ts`). 같은 (알림, 아이)는 `respondedAt`을 문자열이 아니라 시각으로 읽어 더 늦은 값을 남기고, `statusChanged`가 `false`면 위치만 바꾸고, 응답이 있는 아이의 `no-response`는 무시한다. 캐시에 없는 알림이나 아이면 초기 조회를 다시 부른다. 조회 결과에도 같은 규칙으로 그 사이 받은 이벤트 값을 지킨다.
- 끊기거나 네트워크 오류면 1초부터 두 배씩 최대 30초(±20% 흔들림)를 기다려 다시 연결한다. `connected`를 받으면 다시 1초부터다. 서버가 30분 뒤 연결을 끝내도 같은 방법으로 다시 붙는다. `401`이면 멈추고 토큰을 지워 로그인 화면으로 간다. `403`이면 멈추고 앱 공통 403 처리(`src/app/RootLayout.tsx`)로 넘긴다. 화면을 떠나거나, 로그아웃하거나, 토큰이 바뀌면 끊고 기다리던 재연결도 지운다. 백그라운드 탭에서도 연결은 둔다.
- 위치는 메모리의 Query 캐시와 화면에만 둔다. 로그, URL, `localStorage`에 남기지 않고, 최근 기록과 읽기 프로그램 알림 글에도 넣지 않는다.

## 작업 방법

이 레포의 규칙은 [AGENTS.md](AGENTS.md)에 있다.

PR과 `main` push 때 GitHub Actions CI(`.github/workflows/ci.yml`)가 `npm ci`, `typecheck`, `lint`, `test`, `build` 를 돌린다. 브랜치 보호 규칙이 없으므로 머지하는 사람이 PR의 Checks가 모두 통과했는지 직접 확인한다.
