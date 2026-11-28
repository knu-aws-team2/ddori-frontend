<div align="center">

<img src="./docs/images/icon.png" width="96" alt="DDORI 아이콘" />

# DDORI Frontend

### 📱 아이, 보호자, 관리자가 함께 쓰는 어린이 재난 대응 PWA

> **"평소엔 놀이처럼, 그날엔 침착하게."**<br/>
> 평소에는 레슨과 배지로 재난 대응을 익히고,<br/>
> 재난 알림이 오면 쉬운 말과 행동 카드, 버튼 한 번의 응답에만 집중하게 합니다.

[![앱 열기](https://img.shields.io/badge/앱_열기-DDORI-58B368?style=for-the-badge)](https://dadf4g1p0rou0.cloudfront.net)
[![PWA](https://img.shields.io/badge/PWA-설치_가능-5A0FC8?style=for-the-badge&logo=pwa&logoColor=white)](https://dadf4g1p0rou0.cloudfront.net)
[![docs](https://img.shields.io/badge/docs-기획과_아키텍처-F28AB2?style=for-the-badge&logo=github&logoColor=white)](https://github.com/knu-aws-team2/ddori-docs)

AWS Career Launchpad 경북대학교 PBL, GenAI 서비스 트랙 2팀, 2026.11

</div>

<!-- 시연 영상: GitHub 웹 편집기에서 DdoriShowcase-github.mp4를 이 자리에 끌어다 놓으면 user-attachments 주소가 생긴다. 그 주소 한 줄로 아래 <p> 블록을 바꾼다. -->
<p align="center">
  <img src="./docs/images/hero.jpg" width="80%" alt="DDORI 로고와 도우미 캐릭터 또또, 리리" />
</p>

---

### 💡 화면을 만들 때 지킨 것

| 원칙 | 화면에서는 |
| --- | --- |
| **그날엔 행동에만 집중** | 재난 알림이 오면 어느 탭에 있든 홈으로 돌아오고, 학습 탭과 레벨, 배지를 잠급니다 |
| **읽지 못해도 알 수 있게** | 큰 글씨의 쉬운 문장, 어려운 말 풀이, 소리로 듣기, 그림이 있는 행동 카드로 안내합니다 |
| **버튼 한 번으로 보호자에게** | "괜찮아요", "도와줘요" 두 버튼만 둡니다. 위치는 "도와줘요"를 눌렀을 때만 보냅니다 |
| **실패해도 멈추지 않게** | 서버 음성(Amazon Polly)을 못 받으면 브라우저 음성으로 읽고, 쉬운 말 변환이 실패해도 기본 문장과 행동 카드는 보여 줍니다 |

---

## 목차

<table>
<tr>
<td width="50%" valign="top">

### 📋 화면 소개

- [주요 기능](#주요-기능)
- [화면 구성](#화면-구성)
- [서버와 주고받는 방식](#서버와-주고받는-방식)
- [기술 스택](#기술-스택)

</td>
<td width="50%" valign="top">

### 🛠 개발 안내

- [시작하기](#시작하기)
- [폴더 구조](#폴더-구조)
- [배포](#배포)
- [더 읽을 문서](#더-읽을-문서)
- 🛠 [개발 가이드](docs/DEVELOPMENT.md)

</td>
</tr>
</table>

---

## 주요 기능

### 🧒 아이

<table>
<tr>
<td width="50%" valign="top">

#### 📩 1. 쉬운 말 재난 안내

<img src="./docs/images/alert.jpg" alt="쉬운 말로 바꾼 지진 알림과 소리로 듣기 버튼" />

재난문자를 아이가 이해할 수 있는 문장으로 바꿔 보여 줍니다.
원래 문자도 함께 두고, "어려운 말 뜻"을 누르면 낱말 풀이가 열립니다. 소리로 듣기는 Amazon Polly 음성으로 읽어 줍니다.

</td>
<td width="50%" valign="top">

#### ✅ 2. 따라 하기 행동 카드

<img src="./docs/images/cards.jpg" alt="따라 해요 행동 카드 4장을 모두 체크한 화면" />

지금 해야 할 행동을 카드로 하나씩 보여 주고, 아이가 직접 체크하며 따라 합니다.
카드는 국민행동요령에서 가져온 것만 씁니다.

</td>
</tr>
<tr>
<td width="50%" valign="top">

#### 🎓 3. 학습과 배지

<img src="./docs/images/quiz.jpg" alt="지진 첫 레슨의 OX 문제와 정답 화면" />

재난별 레슨을 OX, 객관식, 순서 맞추기로 풀고 포인트와 배지를 모읍니다.
문제는 관리자가 검수해 저장한 것만 나옵니다.

</td>
<td width="50%" valign="top">

#### 💬 4. 또또에게 묻기

<img src="./docs/images/ask.jpg" alt="엘리베이터 타도 돼라는 질문에 근거와 함께 답한 화면" />

궁금한 것을 물으면 또또가 쉬운 말로 답하고, 어떤 국민행동요령에서 찾았는지 근거를 붙입니다.
근거를 찾지 못하면 지어내지 않고 모른다고 답합니다.

</td>
</tr>
</table>

### 👪 보호자와 🛠️ 관리자

<table>
<tr>
<td width="50%" valign="top">

#### 📡 5. 실시간 아이 상태

<img src="./docs/images/guardian.jpg" alt="아이가 괜찮아요를 누르자 보호자 화면이 민우 안전해요로 바뀐 모습" />

아이가 "괜찮아요"를 누르면 보호자 화면이 SSE로 바로 바뀝니다.
"도와줘요"면 아이 위치를 함께 보여 줍니다.

</td>
<td width="50%" valign="top">

#### 🔁 6. 무응답 재알림

<img src="./docs/images/reminder.jpg" alt="응답 기다리는 중, 재알림 1회가 표시된 보호자 화면" />

아이가 3분 동안 응답하지 않으면 다시 알리고, 보호자 화면에 재알림 횟수를 보여 줍니다.
아이가 응답하면 재알림이 멈춥니다.

</td>
</tr>
<tr>
<td width="50%" valign="top">

#### 📣 7. 모의 재난문자 (관리자)

<img src="./docs/images/admin-mock.jpg" alt="관리자 모의 재난문자 발송 화면과 아이, 보호자 화면" />

시연과 개발을 위해 지역, 재난 종류, 문장을 골라 모의 재난문자를 보냅니다.
실제 수집과 같은 처리 경로를 거쳐 아이와 보호자에게 갑니다.

</td>
<td width="50%" valign="top">

#### 🧪 8. 학습 문제 생성과 검수 (관리자)

<img src="./docs/images/admin-lesson.jpg" alt="AI가 만든 문제를 근거 원문과 아이 화면 미리보기로 검수하는 화면" />

AI가 만든 문제 후보를 근거 원문, 아이 화면 미리보기와 나란히 놓고 검수합니다.
수락한 문제 4개가 모이면 레슨으로 저장되고 아이 학습 탭에 바로 나타납니다.

</td>
</tr>
</table>

이 밖에 가까운 대피소와 걸어가는 길을 지도로 보여 주고(아이, 보호자), 보호자는 지난 알림과 응답 기록을 봅니다.

> 기능별 완료 기준은 [docs FEATURES.md](https://github.com/knu-aws-team2/ddori-docs/blob/main/FEATURES.md)에 있습니다.

---

## 화면 구성

PWA 하나에 역할별 경로를 나눴습니다. 로그인한 역할이 아닌 경로로 들어가면 그 역할의 홈으로 돌려보냅니다.

| 역할 | 경로 | 화면 |
| --- | --- | --- |
| **공통** | `/`, `/login`, `/signup` | 시작, 보호자 로그인, 아이 연결 코드 로그인(`?role=child`), 보호자 가입과 아이 연결 코드 |
| **아이** | `/child` | 홈. 평상시, 재난 알림, 응답 뒤 화면이 알림 상태에 따라 바뀝니다 |
| | `/child/learn`, `/child/learn/ask` | 재난별 배지 판, 레슨 풀이, 또또에게 묻기 |
| | `/child/shelter`, `/child/settings` | 대피소 지도, 설정 |
| **보호자** | `/guardian` | 홈. 대기, 응답 기다림, 안전, 긴급 화면이 아이 상태에 따라 바뀝니다 |
| | `/guardian/history`, `/guardian/shelter`, `/guardian/settings` | 기록, 대피소, 설정 |
| **관리자** | `/admin`, `/admin/mock-alerts` | 학습 섹션과 레슨 만들기, 모의 재난문자 |

> 전체 경로와 Figma 화면 번호는 [개발 가이드의 화면 경로](docs/DEVELOPMENT.md#화면-경로)에 있습니다.

---

## 서버와 주고받는 방식

```mermaid
flowchart LR
    subgraph PWA["📱 DDORI PWA"]
        UI["화면<br/>아이, 보호자, 관리자"] --> Q["TanStack Query<br/>openapi-fetch"]
        SW["서비스 워커<br/>앱 파일 캐시, 푸시 표시"]
    end
    Q -->|"REST"| CF["CloudFront<br/>/api/*"]
    Q -->|"SSE 보호자 실시간"| CF
    CF --> BE["⚙️ backend<br/>Spring Boot (EC2)"]
    BE -->|"Web Push"| SW
    UI --> MAP["🗺️ MapLibre<br/>오픈스트리트맵, TMAP 경로"]
```

| 방식 | 쓰는 곳 | 이렇게 골랐습니다 |
| --- | --- | --- |
| **REST** | 로그인, 알림 조회, 응답, 학습, 관리자 | Swagger(OpenAPI)에서 만든 타입으로 `openapi-fetch`가 호출합니다. 명세가 바뀌면 타입 검사에서 바로 드러납니다 |
| **SSE** | 보호자 홈 | 아이 응답과 재알림을 서버가 밀어 줍니다. 보호자는 받기만 하면 되고 서버에 새 의존성이 필요 없어 SSE를 골랐습니다. 끊기면 1초부터 최대 30초 간격으로 다시 붙습니다 |
| **Web Push** | 아이, 보호자 | 앱이 닫혀 있어도 재난 알림을 받습니다. iOS는 홈 화면에 추가한 앱(16.4 이상)에서만 받으므로 화면에서 안내합니다 |

---

## 기술 스택

| 분류 | 기술 | 고른 이유 |
| --- | --- | --- |
| **화면** | ![React](https://img.shields.io/badge/React_19-61DAFB?style=flat-square&logo=react&logoColor=black) ![TypeScript](https://img.shields.io/badge/TypeScript_6-3178C6?style=flat-square&logo=typescript&logoColor=white) ![Vite](https://img.shields.io/badge/Vite_8-646CFF?style=flat-square&logo=vite&logoColor=white) | 팀이 익숙한 조합으로 PWA 하나에 세 역할의 화면을 만듭니다([ADR 0008](https://github.com/knu-aws-team2/ddori-docs/blob/main/decisions/0008-frontend-stack.md)) |
| **라우팅** | ![React Router](https://img.shields.io/badge/React_Router_8-CA4245?style=flat-square&logo=reactrouter&logoColor=white) | 역할별 중첩 라우트에 탭 레이아웃과 경로 보호를 끼웁니다 |
| **서버 상태** | ![TanStack Query](https://img.shields.io/badge/TanStack_Query_5-FF4154?style=flat-square&logo=reactquery&logoColor=white) ![openapi-fetch](https://img.shields.io/badge/openapi--fetch-6BA539?style=flat-square&logo=openapiinitiative&logoColor=white) | 알림 목록을 주기적으로 다시 부르고, 푸시나 SSE가 오면 캐시를 갱신합니다 |
| **스타일** | ![Tailwind](https://img.shields.io/badge/Tailwind_CSS_4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white) | Figma 디자인을 폭 390px 모바일 화면으로 옮깁니다 |
| **PWA** | ![PWA](https://img.shields.io/badge/vite--plugin--pwa-5A0FC8?style=flat-square&logo=pwa&logoColor=white) ![Workbox](https://img.shields.io/badge/Workbox_7-FF6F00?style=flat-square&logo=googlechrome&logoColor=white) | 앱 설치와 Web Push를 위해 서비스 워커를 직접 씁니다. 앱 스토어 없이 휴대폰에 설치됩니다 |
| **지도** | ![MapLibre](https://img.shields.io/badge/MapLibre_GL_JS_6-396CB2?style=flat-square&logo=maplibre&logoColor=white) | 스타일 URL만 바꾸면 Amazon Location 지도로 옮길 수 있습니다. 시연 기간에는 오픈스트리트맵과 TMAP 보행자 경로를 씁니다([ADR 0012](https://github.com/knu-aws-team2/ddori-docs/blob/main/decisions/0012-shelter-map-demo.md)) |
| **테스트** | ![Vitest](https://img.shields.io/badge/Vitest_5-6E9F18?style=flat-square&logo=vitest&logoColor=white) ![Testing Library](https://img.shields.io/badge/Testing_Library-E33332?style=flat-square&logo=testinglibrary&logoColor=white) ![MSW](https://img.shields.io/badge/MSW_3-FF6A33?style=flat-square&logo=mockserviceworker&logoColor=white) | backend 없이도 응답 시나리오를 바꿔 가며 화면을 만들고 테스트합니다 |
| **품질** | ![ESLint](https://img.shields.io/badge/ESLint_10-4B32C3?style=flat-square&logo=eslint&logoColor=white) ![Prettier](https://img.shields.io/badge/Prettier_3-F7B93E?style=flat-square&logo=prettier&logoColor=black) | PR마다 CI가 타입 검사, lint, 테스트, 빌드를 돌립니다 |

> 버전은 정확히 고정합니다. 전체 버전 표는 [개발 가이드](docs/DEVELOPMENT.md#개발-환경)에 있습니다.

---

## 시작하기

Node.js 24 이상이 필요합니다.

```bash
npm ci
npm run dev        # http://localhost:5173
```

`/api` 요청은 `http://localhost:8080`(로컬 backend)으로 프록시됩니다.

> [!TIP]
> backend 없이 화면만 보려면 주소 뒤에 `?scenario=default`를 붙입니다. MSW가 backend 규칙대로 응답을 흉내 냅니다.
> `guardian-live`(보호자 실시간), `alert-fire`(화재 알림), `voice-failed`(서버 음성 실패)처럼 상황별 시나리오가 있습니다. 목록은 [개발 가이드의 MSW 시나리오](docs/DEVELOPMENT.md#msw-시나리오)에 있습니다.

| 명령 | 하는 일 |
| --- | --- |
| `npm run typecheck` | 타입 검사 |
| `npm run lint` | ESLint 검사 |
| `npm test` | Vitest 테스트 |
| `npm run build && npm run preview` | 운영 빌드 확인. 서비스 워커와 푸시는 이때만 켜집니다 |
| `npm run api:types` | 로컬 backend Swagger에서 API 타입을 다시 만듭니다 |

| 환경변수 | 쓰는 곳 |
| --- | --- |
| `VITE_TMAP_APP_KEY` | 대피소 가는 길(TMAP 보행자 경로). 비우면 길 안내만 빠집니다 |
| `VITE_MAP_STYLE_URL` | 지도 스타일. 비우면 오픈스트리트맵 타일을 씁니다 |

---

## 폴더 구조

```text
src/
├── app/         # 라우트, 레이아웃, 경로 보호, 서비스 워커 등록
├── pages/       # 화면 (auth, child, guardian, admin)
├── features/    # 사용자 동작 단위 (child-alerts, guardian-alerts, training, ask, shelters, push, admin-*)
├── entities/    # 도메인 모델과 API 호출 (alert, child, guardian, training, shelter ...)
├── shared/      # 공통 UI, API 클라이언트와 OpenAPI 타입, 에셋
├── mocks/       # MSW 핸들러와 시나리오
└── sw/          # 서비스 워커 (캐시, Web Push)
infra/           # CloudFormation 템플릿 (S3, CloudFront, 배포 역할)
docs/            # 개발 가이드, 작업 규칙, 백로그, README 그림
```

---

## 배포

```mermaid
flowchart LR
    P["🔀 main에 머지"] --> C["✅ CI<br/>typecheck, lint, test, build"]
    C --> D["🚀 Deploy<br/>GitHub OIDC로 AWS 역할"]
    D --> S["🪣 S3<br/>assets 먼저, sw.js 마지막"]
    S --> F["🌐 CloudFront<br/>캐시 무효화"]
```

`main`에 머지되고 CI가 통과하면 GitHub Actions가 빌드 결과를 S3에 올리고 CloudFront 캐시를 비웁니다. GitHub에 AWS 키를 두지 않고 OIDC로 배포 역할을 맡습니다.
CloudFront는 `/api/*` 요청을 backend로 넘겨서, 화면과 API가 같은 주소를 씁니다. 리소스는 [infra/README.md](infra/README.md)에 있습니다.

---

## 더 읽을 문서

| 문서 | 내용 |
| --- | --- |
| 🛠 [**개발 가이드**](docs/DEVELOPMENT.md) | 개발 환경, 화면 경로, 경로 보호, MSW 시나리오, 지도, PWA와 Web Push, API 연동 규칙 |
| 🤝 [작업 규칙](docs/AGENTS.md) | 브랜치, 커밋, 인증과 개인정보, 푸시 규칙 |
| 📋 [백로그](docs/BACKLOG.md) | 작업 목록과 진행 상황 |
| ☁️ [infra/README.md](infra/README.md) | S3, CloudFront 배포 스택 |
| 📚 [docs 레포](https://github.com/knu-aws-team2/ddori-docs) | 서비스 소개, 기능 명세, 아키텍처, ADR |
| 📑 [backend Swagger](https://d26wvag35pe5uj.cloudfront.net/swagger-ui/index.html) | API 명세 |
