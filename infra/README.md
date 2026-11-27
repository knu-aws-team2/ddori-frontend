# infra

AWS 리소스를 만드는 CloudFormation 템플릿을 둔다. 작성 규칙은 [backend infra/README.md](https://github.com/knu-aws-team2/ddori-backend/blob/main/infra/README.md)와 같다(YAML 한 파일에 스택 하나, 설명은 `#` 주석에 한국어, 값은 영어).

## 스택

| 스택 이름        | 템플릿          | 만드는 것                                                                                                                                     | 이슈                                                             | 상태                           |
| ---------------- | --------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- | ------------------------------ |
| `ddori-frontend` | `frontend.yaml` | 화면 파일 S3 버킷, CloudFront(기본은 S3, `/api/*`는 백엔드), 경로 변환 CloudFront 함수, GitHub OIDC 공급자(없을 때), GitHub Actions 배포 역할 | [#40](https://github.com/knu-aws-team2/ddori-frontend/issues/40) | 배포됨 (2026-11-27, 개인 계정) |

## 준비

1. `aws login`으로 로그인하고 리전이 `ap-southeast-2`인지 본다.

   ```
   aws sts get-caller-identity
   aws configure get region
   ```

2. Windows PowerShell에서는 먼저 `$env:AWS_CLI_FILE_ENCODING = 'UTF-8'`을 실행한다. 한국어 주석이 든 템플릿을 cp949로 읽어 `deploy`가 실패하는 것을 막는다.

## 배포 (ddori-frontend)

명령은 레포 루트에서 한 줄로 실행한다.

1. 계정에 GitHub OIDC 공급자가 있는지 본다. 계정에 URL당 하나만 만들 수 있다.

   ```
   aws iam list-open-id-connect-providers
   ```

   `token.actions.githubusercontent.com`이 이미 있으면 2번에 `--parameter-overrides ExistingOidcProviderArn=<그 ARN>`을 붙인다. 없으면 스택이 만든다.

2. 스택을 배포한다. CloudFront를 만드는 데 몇 분 걸린다.

   ```
   aws cloudformation deploy --template-file infra/frontend.yaml --stack-name ddori-frontend --capabilities CAPABILITY_IAM --tags project=ddori --no-fail-on-empty-changeset
   ```

   백엔드 주소가 바뀌면 `--parameter-overrides BackendDomainName=<새 CloudFront 도메인>`을 붙여 다시 배포한다.

3. 출력 값을 GitHub 레포 변수(Settings → Secrets and variables → Actions → Variables)에 넣는다. 비밀 값이 아니라 Variables에 둔다.

   ```
   aws cloudformation describe-stacks --stack-name ddori-frontend --query "Stacks[0].Outputs[*].[OutputKey,OutputValue]" --output text
   ```

   | 레포 변수                  | 값                    |
   | -------------------------- | --------------------- |
   | `DEPLOY_ROLE_ARN`          | 출력 `DeployRoleArn`  |
   | `FRONTEND_BUCKET`          | 출력 `BucketName`     |
   | `FRONTEND_DISTRIBUTION_ID` | 출력 `DistributionId` |
   | `AWS_REGION`               | `ap-southeast-2`      |

   `gh variable set FRONTEND_BUCKET --body <값>`으로도 넣을 수 있다.

4. 이후에는 `main`에 머지되고 CI가 통과하면 `.github/workflows/deploy.yml`이 배포한다. 같은 커밋을 다시 배포하려면 Actions에서 Deploy를 직접 실행한다.

## 삭제

```
aws s3 rm s3://<BucketName> --recursive
aws cloudformation delete-stack --stack-name ddori-frontend
aws cloudformation wait stack-delete-complete --stack-name ddori-frontend
```

이 스택이 OIDC 공급자를 만들었다면 같이 지워진다. 같은 계정의 다른 스택이 그 공급자를 `ExistingOidcProviderArn`으로 쓰고 있으면 그 스택을 먼저 고친다.

## 템플릿 설명

- **경로 변환은 CloudFront 함수로 한다:** `/child`처럼 마지막 `/` 뒤에 `.`이 없는 경로는 viewer-request 함수가 `/index.html`로 바꾼다. 함수는 기본 경로에만 붙는다. CloudFront 오류 응답(403/404 → `index.html`)은 배포 전체에 걸려 `/api`의 404까지 HTML로 바꾸므로 쓰지 않는다.
- **없는 파일은 403:** 버킷 정책이 CloudFront에 `s3:GetObject`만 준다. `ListBucket`이 없어서 없는 파일(예: 지워진 옛 `assets`)은 404가 아니라 403으로 온다.
- **캐시:** 기본 경로는 관리형 `CachingOptimized`라 원본의 `Cache-Control`을 따른다. 워크플로가 `assets/`는 1년 `immutable`, 나머지는 `no-cache`로 올린다. 경로 변환이 캐시 조회보다 먼저라 모든 화면 경로가 `/index.html` 캐시 하나를 쓴다. 그래서 배포 때 `/index.html /sw.js /manifest.webmanifest`를 무효화한다.
- **`/api/*`:** 백엔드 CloudFront로 넘긴다. 캐시 끔(`CachingDisabled`), `Host`만 빼고 헤더, 쿼리, 쿠키를 넘김(`AllViewerExceptHostHeader`), 모든 메서드 허용, 압축 끔(SSE가 버퍼에 쌓이지 않게), 원본 응답 대기 30초. `POST`를 리다이렉트하면 본문이 사라지므로 http 리다이렉트 대신 `https-only`로 둔다.
- **백엔드 주소는 파라미터:** 백엔드 스택(`dodam-app`)과 다른 계정에도 만들 수 있게 Export 대신 `BackendDomainName`으로 받는다.
- **배포 역할:** 토큰의 `sub`가 `repo:knu-aws-team2@356509190/ddori-frontend@1471871622:ref:refs/heads/main`과 같아야 맡는다(immutable subject). 권한은 이 버킷의 `ListBucket`, `PutObject`, `DeleteObject`와 이 배포의 `CreateInvalidation`뿐이다. 레포 이름을 바꾸면 `GitHubSubject`를 고쳐 다시 배포한다.
