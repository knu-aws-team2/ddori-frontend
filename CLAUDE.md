# ddori-frontend

DDORI(또리) 프론트엔드. 재난문자를 아이가 이해할 수 있는 쉬운 말로 바꿔 주고, 아이의 안전 상태를 보호자에게 알려 주는 어린이 재난 대응 PWA.
아이·보호자 화면을 하나의 앱으로 만든다. (관리자 화면은 이번 범위가 아니다)

- 최종 발표: 2026-11-28(토). 발표 데모 흐름이 동작하는 것이 최우선이다.
- 작업 목록과 진행 상황: `docs/BACKLOG.md` (작업을 시작하기 전에 꼭 읽고, 끝나면 체크한다)
- 팀 문서: knu-aws-team2/docs (PROJECT.md, FEATURES.md, ARCHITECTURE.md)
- API 명세: backend Swagger 원본 → 로컬 backend 실행 후 http://localhost:8080/swagger-ui/index.html

## 기술 스택

팀 frontend 레포와 같은 버전으로 맞춘다.
React 19 · Vite 8 · TypeScript 6 · React Router · TanStack Query 5 · Tailwind CSS 4 · Vitest · React Testing Library · MSW · ESLint · Prettier

- `/api` 요청은 Vite 프록시로 http://localhost:8080 에 보낸다.
- backend가 없어도 화면을 만들 수 있게 MSW 목데이터를 먼저 쓴다. API가 준비되면 실제 호출로 바꾼다.

## 디자인 (Figma)

- fileKey: `NZWDM1W1jyILOA3tWb5Ngv`
- 화면 하나를 만들 때: Figma MCP `get_design_context`로 해당 nodeId를 읽고, 이미 만든 공통 컴포넌트와 토큰으로 바꿔서 구현한다. Figma가 준 코드를 그대로 붙여 넣지 않는다.
- 폭 390px 모바일 기준. 좌우 여백 24px, 콘텐츠 폭 342px.

### 화면 nodeId

| 코드 | 화면 | nodeId | 경로(제안) |
|---|---|---|---|
| S-01 | 시작화면 | 62:443 | `/` |
| S-02 | 로그인 – 보호자 | 62:465 | `/login` |
| S-03 | 로그인 – 아이(연결 코드) | 62:500 | `/login?role=child` |
| S-04 | 회원가입 – 보호자 | 64:453 | `/signup` |
| S-05 | 가입 완료 – 아이 연결 코드 | 64:511 | `/signup/done` |
| K-01 | 메인 – 아이 (평상시) | 34:1028 | `/child` |
| K-02 | 재난 알림 | 49:101 | `/child` (알림 있을 때) |
| K-03 | 도와줘요 누른 뒤 | 49:211 | `/child` |
| K-04 | 괜찮아요 누른 뒤(완료) | 50:229 | `/child` |
| K-05 | 학습 (기본) | 50:304 | `/child/learn` |
| K-06 | 학습 – 퀴즈 정답 / 오답 | 50:391 / 55:1581 | `/child/learn` |
| K-07 | 학습 – 잠금(재난 중) | 50:520 | `/child/learn` |
| K-08 | 대피소 | 52:481 | `/child/shelter` |
| P-01 | 메인 – 보호자 (평상시) | 43:206 | `/guardian` |
| P-02 | 현황 – 응답 대기 | 54:555 | `/guardian` |
| P-03 | 현황 – 안전 | 54:623 | `/guardian` |
| P-04 | 현황 – 도와줘요(긴급) | 54:695 | `/guardian` |
| P-05 | 기록 / 기록 없음 | 54:787 / 54:851 | `/guardian/history` |
| P-06 | 설정 | 54:856 | `/guardian/settings` |

### 공통 컴포넌트 nodeId (components 섹션 12:1655)

| 컴포넌트 | nodeId | 변형 |
|---|---|---|
| Header/아이, Header/보호자 | 67:500, 67:501 | |
| TabBar/아이 | 67:543 | 홈 · 학습 · 대피처 |
| TabBar/보호자 | 67:585 | 홈 · 기록 · 대피처 |
| Button | 48:124 | 색: 초록·빨강·노랑·흰색 / 크기: L(64)·S(46) |
| Button/응답 | 74:2503, 74:2504, 74:2517 | 괜찮아요·도와줘요·119 전화 × 기본·눌림 |
| Step/행동카드 | 48:137 | 기본·완료 |
| Card/대피소 | 48:138 | |
| Row/기록 | 48:171 | |
| Bubble/아이 | 48:177 | |
| StatusCard/보호자 | 48:170 | 대기·응답대기·안전·긴급 |
| Segmented/역할 | 62:437 | 아이·보호자 |
| Input/텍스트 | 62:438 | |
| Checkbox/동의 | 64:452 | 선택·해제 |
| Footer/아이, Footer/보호자 | 47:261, 47:263 | |
| placeholder/지도 | 52:462 | |
| 아이콘 (icon/*) | 47:6 ~ 62:426 | 24px |
| 캐릭터·배지 이미지 | character 섹션 33:787 | 또또(초록, 아이), 리리(분홍, 보호자) |

## 팀 규칙

팀 frontend 레포의 규칙을 그대로 따른다. 폴더 구조, API, 상태 관리, 테스트, UI 문구 규칙은 아래 파일이 기준이다.

@docs/AGENTS.md

- 디자인 토큰(@theme)은 `src/app`에, Figma 공통 컴포넌트는 `src/shared/ui`에 둔다.
- 캐릭터·배지·아이콘 이미지는 `src/shared/assets`에 둔다.
- 관리자(admin) 화면은 이번 범위가 아니다.
- UI 문구에 중간점(·)을 쓰지 않는 규칙 때문에, Figma 문구에 ·가 있으면 쉼표나 줄바꿈으로 바꾼다.

## Git, 커밋, PR 규칙 (팀 ddori-docs AGENTS.md 요약)

- main에 직접 커밋·push하지 않는다. 작업은 브랜치에서 하고 PR로 머지한다.
- 브랜치 이름: `feat/<기능ID>-<짧은-영문>` (예: `feat/ALERT-04-child-response`). 기능 ID가 없는 작업은 `feat/design-tokens`처럼 쓴다.
- 커밋 메시지: `type(scope): 한국어 요약` (feat, fix, docs, refactor, test, chore). 예: `feat(alert): 재난 알림 화면 추가`
- PR은 `.github/pull_request_template.md` 양식을 채운다. 이슈가 있으면 `Closes #번호`를 쓴다.
- 커밋에 `Co-authored-by` 트레일러를 넣지 않고, PR 설명에 "Generated with Claude Code" 같은 AI 생성 문구를 넣지 않는다.
- 커밋 전: typecheck → lint → test. PR 전: build까지.

## 작업 규칙

- 답과 설명, 커밋 메시지는 한국어로 쓴다.
- 사용자가 요청하기 전에는 git commit·push를 하지 않는다.
- 한 번에 BACKLOG 항목 하나만 한다. 끝나면 `npm run typecheck && npm run lint`를 돌리고 BACKLOG에 체크한다.
- 새 컴포넌트를 만들기 전에 `src/components`에 이미 있는지 먼저 확인한다.
- 색·글자 크기·간격은 Tailwind 토큰으로 쓰고, 화면 코드에 hex 값을 직접 쓰지 않는다.
- 아이 화면 문구는 초등학생이 읽을 수 있는 쉬운 말과 짧은 문장으로 쓴다(팀 frontend AGENTS.md의 UI 문구 규칙을 따른다).
- 버튼 터치 영역은 최소 44px로 한다.
