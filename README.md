# Spatial Index

> **Collect spaces. Decode aesthetics.**

인테리어·공간 디자인 레퍼런스를 **URL 하나로 모으고**, AI가 공간의 물리적·감각적 디자인 속성으로 **분류·태깅**해, 여러 조건을 조합해 **다시 찾을 수 있게** 하는 공간 디자인 아카이빙 웹앱입니다. AE/static 대표 디자이너의 실무용 MVP로 만들었습니다.

- 작성자: 윤수인 (AE/static)
- 배포 주소: https://my-app-pi-eight-76.vercel.app (관리자 비밀번호로 로그인하는 개인용 앱입니다)

## 왜 만들었나

Pinterest, Are.na, SAVE E 같은 여러 플랫폼에 흩어진 레퍼런스는 "확산광이 드는 목재 공간"처럼 **디자인 속성으로 다시 찾기 어렵습니다.** Spatial Index는 수집과 분류를 자동으로 하고, 사용자는 필요할 때만 태그를 고치면 되도록 설계했습니다.

## 주요 기능

**1. URL 기반 수집과 출처 관리**
- URL을 붙여넣으면 제목·설명·출처·이미지 후보를 읽어 저장합니다. 후보가 2장 이상이면 고르는 화면이 뜹니다.
- 이미지 주소와 해시값으로 중복을 막고, 다른 페이지의 같은 이미지는 추가 출처로 연결합니다.
- 이미지를 가져올 수 없는 링크(PDF, 로그인이 필요한 페이지 등)도 이유와 함께 링크로 저장합니다.
- 이미지는 원본 URL을 참조하며, 분석용으로 받은 이미지는 해시값만 남기고 폐기합니다.

**2. AI 자동 분류·태깅과 복합 검색**
- AI가 레퍼런스 유형(Space, Material, Graphic, Object, Archive, Concept)과 Standard Tags(최대 15개), Descriptive Tags(최대 5개), Credits, 감각 프로필 점수를 붙입니다.
- AI 응답은 그대로 믿지 않고, 태그 개수·축별 규칙·유형별 적용 범위·목록 밖 태그를 코드에서 다시 검사합니다.
- 태그는 4개 층위(Physical / Perceptual / Experiential / Contextual)의 계층형 분류 체계([TAXONOMY.md](TAXONOMY.md))를 따릅니다.
- 검색은 같은 축 안은 OR, 축끼리는 AND로 묶고, 상위 태그는 하위 태그를 포함합니다.
- 영어·한국어·혼용 키워드("오크 diffused")를 같은 태그로 찾고, 태그는 English / 한국어 / 한·영 병기로 볼 수 있습니다.

**3. 운영 장치**
- 관리자 비밀번호 로그인 (5번 틀리면 15분 잠금, 로그인 7일 유지)
- AI 분석 하루 50건·월 $10 한도. 한도에 걸려도 수집과 저장은 계속됩니다.
- 사용자가 고친 태그는 재분석해도 유지됩니다.

## 기술 스택

| 구분 | 기술 |
|---|---|
| 프레임워크 | Next.js 16 (App Router), TypeScript, Tailwind CSS |
| AI 분석 | OpenAI API (`gpt-5.4-mini`). Claude API 코드도 함께 있음 |
| 데이터베이스 | Neon PostgreSQL |
| 배포 | Vercel |

## 문서

| 문서 | 내용 |
|---|---|
| [PRD.md](PRD.md) | 서비스 기획서: 문제 정의, 목표, 기능 범위, 보안, 데이터 구조 |
| [PLAN.md](PLAN.md) | 구현 계획: 성공 기준, 작업 순서, 설계 요약 |
| [TAXONOMY.md](TAXONOMY.md) | Standard Tags 분류 체계 v0.1 |
| [DECISIONS.md](DECISIONS.md) | 결정 기록과 근거 |
| [SITE_TEST.md](SITE_TEST.md) | 지원 사이트별 수집 시험 결과 |

## 로컬에서 실행하기

```bash
npm install
npm run db:migrate      # 데이터베이스 표 만들기
npm run taxonomy:seed   # 분류 체계 넣기
npm run dev
```

`.env`에 아래 이름의 값이 필요합니다. 값은 저장소에 올리지 않습니다.

- `DATABASE_URL`: Neon PostgreSQL 접속 주소
- `OPENAI_API_KEY`: AI 분석용 (또는 `ANTHROPIC_API_KEY`)
- `ADMIN_PASSWORD`: 로그인 비밀번호
- `SESSION_SECRET`: 로그인 쿠키 서명용 임의 문자열

그 밖의 명령: `npm run lint`, `npm test`, `npm run build`
