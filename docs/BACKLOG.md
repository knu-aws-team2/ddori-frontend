# BACKLOG

최종 발표 2026-11-28(토). 우선순위: **P0** 발표 데모에 꼭 필요 · **P1** 있으면 좋음 · **P2** 시간 남으면.
항목 하나가 끝나면 `[x]`로 바꾸고, 막힌 것은 "막힘" 메모를 남긴다.

## 발표 데모 시나리오 (P0가 이 흐름을 끝까지 동작시켜야 한다)

1. 보호자가 가입하고 아이 연결 코드를 받는다 (S-04 → S-05)
2. 아이가 연결 코드로 로그인한다 (S-03 → K-01)
3. 재난문자가 오면 아이 화면에 쉬운 말 알림과 행동 카드가 뜬다 (K-02)
4. 아이가 "도와줘요"를 누르면 보호자 화면이 긴급으로 바뀐다 (K-03 → P-04)
5. 아이가 "괜찮아요"를 누르면 보호자 화면이 안전으로 바뀐다 (K-04 → P-03)

---

## 0단계 · 세팅 (11/26 오전)

- [ ] P0 팀 frontend 레포의 설정 파일을 가져와 같은 버전으로 맞춘다 (package.json, package-lock.json, .npmrc, vite.config.ts, tsconfig*, eslint.config, .prettierrc, .gitattributes)
- [ ] P0 `npm ci` → `npm run dev` 동작 확인
- [ ] P0 폴더 구조 만들기 (CLAUDE.md 참고)
- [ ] P0 React Router 라우트 뼈대 (CLAUDE.md 화면 표의 경로) + 빈 페이지
- [ ] P0 TanStack Query Provider, MSW 초기 설정
- [x] P1 PWA 매니페스트·아이콘 (vite-plugin-pwa)

## 1단계 · 디자인 기반 (11/26)

- [x] P0 Figma에서 색·글꼴·글자 크기·radius·그림자를 읽어 Tailwind `@theme` 토큰으로 정리 (`src/app/styles.css`, 본문 글꼴은 Pretendard로 통일, Button 주황 없음)
- [x] P0 캐릭터(또또·리리), 배지 6종, 아이콘을 export해서 `src/shared/assets`에 넣기 (아이콘은 `src/shared/ui/Icon`)
- [x] P0 모바일 레이아웃: 390px 기준 가운데 정렬, 데스크톱에서는 폰 폭으로 보이게 (`src/app/AppLayout.tsx`, 좌우 여백은 레이아웃이 넣음)

## 2단계 · 공통 컴포넌트 (11/26)

- [x] P0 Button (색 4 × 크기 2, `src/shared/ui/Button`. Figma에 주황이 없어 4색)
- [x] P0 Button/응답 (괜찮아요·도와줘요·119 × 기본·눌림, `src/shared/ui/ResponseButton`. 눌림은 Figma에 없어 직접 정함)
- [x] P0 Header/아이, Header/보호자 (`src/shared/ui/Header`)
- [x] P0 TabBar/아이, TabBar/보호자 + 탭 레이아웃(Outlet) (`src/shared/ui/TabBar`, `TabLayout`. 아이, 보호자 라우트에 연결함. 레슨 풀이는 탭바 없음)
- [x] P0 캐릭터 히어로 카드 (원 배경 + 캐릭터 + 제목·설명) — 거의 모든 화면에 나온다 (`src/shared/ui/HeroCard`)
- [x] P0 Step/행동카드 (기본·완료, `src/shared/ui/StepCard`. 누르면 완료, 다시 누르면 되돌림)
- [x] P0 StatusCard/보호자 (대기·응답대기·안전·긴급) → 따로 만들지 않고 HeroCard(리리)로 대신함. 대기 pink, 응답대기 yellow, 안전 green, 긴급 danger(진한 빨강). 긴급만 놀라서 달리는 리리(`riri-urgent`, #155)
- [x] P0 Input/텍스트, Segmented/역할, Checkbox/동의, 코드 6칸 입력 (`src/shared/ui/TextInput`, `RoleSegmented`, `ConsentCheckbox`, `CodeInput`. 코드는 숫자만)
- [x] P1 Card/대피소, Row/기록, Bubble/아이, placeholder/지도 (`src/shared/ui/ShelterCard`, `RecordRow`, `Bubble`, `MapPlaceholder`)

## 3단계 · 화면 (MSW 목데이터로 먼저) (11/26 ~ 11/27)

### 시작·로그인
- [ ] P0 S-01 시작화면
- [ ] P0 S-02 보호자 로그인 / S-03 아이 연결 코드 로그인 (역할 토글로 전환)
- [ ] P0 S-04 보호자 회원가입 (약관 전체 동의 포함)
- [ ] P0 S-05 가입 완료 – 아이 연결 코드 표시

### 아이
- [x] P0 K-01 메인 (평상시, 배지 n/5) → 배지는 backend 5종 기준. Figma의 준비왕, 길잡이는 backend에 없음. 배지 누르기는 갈 곳이 정해지면 추가
- [x] P0 K-02 재난 알림 (쉬운 말, 원래 문자 + 단어 풀이, 응답 버튼, 행동 카드 따라 하기). 행동 카드는 한 번에 한 단계씩 보여 주고, 체크하면 다음 카드가 아래에 올라옴(#157)
- [x] P0 K-03 도와줘요 누른 뒤 (위치 전송 카드)
- [x] P0 K-04 괜찮아요 누른 뒤 (대피소 3개, 배지 획득) → 대피소는 Card/대피소 3장, "내 위치로 찾기"를 누르면 가까운 순. 배지는 괜찮아요 배지가 없어 뺌
- [x] P1 K-08 대피소 탭
- [x] P0 아이 설정 /child/settings (내 정보, 배지 현황, 로그아웃) #90 → 보호자 연락처는 backend API가 없어 뺌. 들어가는 아이콘은 #91
- [x] P1 재난 중 아이 설정의 레벨과 내 배지 칸 숨기기 #120 → 학습 잠금과 같은 기준
- [x] P1 알림 거절을 푼 뒤 돌아오면 권한 다시 읽기 #121
- [x] P0 Header 종 아이콘 빼고 설정 아이콘 넣기 (아이 초록, 보호자 분홍, 모든 화면) #91 → 보호자 대피처는 아직 Header 없는 자리표시 화면
- [ ] P1 K-05 / K-06 학습·퀴즈 (정답·오답 피드백)
- [x] P1 레슨에 들어갈 때 레슨 이름 보여 주기 #153 → 문제 화면에 이름표를 늘 두고, 아직 안 끝낸 레슨(AVAILABLE)에만 인트로(커튼)와 재난별 연출을 띄운다
- [x] P2 K-07 학습 잠금 (재난 중)
- [x] P2 음성 읽어 주기 (스피커 아이콘, Polly 또는 Web Speech)

### 보호자
- [ ] P0 P-01 메인 (평상시)
- [ ] P0 P-02 응답 대기 / P-03 안전 / P-04 긴급(아이 위치 지도) — StatusCard 상태만 바꿔서 한 화면으로
- [ ] P1 P-05 기록 (기록 없음 상태 포함)
- [ ] P1 P-06 설정 (연결된 아이, 연락처, 배지 현황)
- [x] P1 보호자 대피소 탭 /guardian/shelter #145 → Figma 시안이 없어 K-08 지도, 가는 길, 카드를 보호자 분홍으로 재사용. 아이가 둘 이상이면 이름 칩으로 고르고, 정렬과 길 안내는 보호자 위치 기준, 처음 5곳 + 더 보기

## 4단계 · API 연결 (11/27)

backend Swagger에서 실제 경로·요청·응답 형식을 확인하고, MSW 핸들러를 실제 형식에 맞춘 다음 실제 호출로 바꾼다.

- [ ] P0 인증: 보호자 가입·로그인, 아이 등록·연결 코드 발급, 아이 코드 로그인 (Cognito 토큰 처리 방식 확인)
- [ ] P0 아이 재난 알림 목록·상세 조회 (최근 7일)
- [x] P0 행동 카드 데이터 조회
- [ ] P0 아이 응답 저장 (괜찮아요·도와줘요 + 위치)
- [ ] P0 보호자 실시간 상태 (SSE 구독)
- [x] P1 모의 재난문자 발송 API로 데모 트리거 만들기 (관리자 로그인 필요, 보호자 토큰은 403)
- [x] P1 학습 경로·레슨·문제·레슨 완료 API
- [x] P1 배지 목록 API
- [x] P2 Web Push 알림

## 5단계 · 마무리 (11/27 밤 ~ 11/28 오전)

- [ ] P0 데모 시나리오 1~5를 처음부터 끝까지 3번 돌려 보기
- [ ] P0 로딩·에러·빈 상태 화면 확인
- [ ] P0 배포 (팀 아키텍처: S3 + CloudFront) — 팀과 배포 위치 확인
- [ ] P1 실제 폰에서 PWA 설치·화면 확인
- [ ] P1 README 작성 (실행 방법, 화면 캡처)
