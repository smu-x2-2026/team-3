# 3조 개발 가이드

이 팀은 **배포하지 않고 내 컴퓨터에서만** 돌려요.

## 우리 팀 기준

| 항목 | 정한 것 |
|---|---|
| 만드는 방식 | Next.js(App Router), TypeScript, Tailwind CSS로 웹을 만든다. **배포하지 않고 내 컴퓨터에서만** 돌린다. |
| DB | DB는 **PostgreSQL**이다. 로컬에서만 쓰므로 설치가 필요 없는 PGlite(`@electric-sql/pglite`)를 쓰고, 데이터 폴더 `.pgdata/`는 `.gitignore`에 넣는다. |
| KEY | `.env.local`에 직접 적기. Git, 보드, 채팅방에 올리지 않기 |
| AI 기능 | 지금은 내 컴퓨터에서 클로드 키로. 배포용 KEY는 나중에 연결 |
| 읽을 데이터 | 엑셀이나 JSON으로 바꿔 `data/`에 넣기 |

## 처음 한 번 준비하기

1. 저장소를 내 컴퓨터로 받아요. 이미 받았다면 최신 내용을 다시 받아요(`git pull`).
2. [Node.js](https://nodejs.org) LTS를 설치해요.
3. 저장소 폴더에서 클로드 코드를 열어요. `CLAUDE.md`의 규칙을 자동으로 읽어요.
4. `prompts.md`의 0단계부터 하나씩 붙여 넣어요.

## KEY 넣는 방법

1. `.env.example`을 복사해 이름을 `.env.local`로 바꿔요.
2. `=` 뒤에 KEY를 **직접** 적어요. AI와의 대화창에는 붙여 넣지 않아요.
3. `git status`를 실행해 `.env.local`이 보이지 않으면 안전해요.
4. 실수로 올렸다면 지우는 것으로는 부족해요. **KEY를 바로 새로 발급**하고 예전 것은 없애요.

## 로컬 PostgreSQL

PGlite는 설치 없이 프로젝트 폴더 안에서 도는 PostgreSQL이에요. 데이터는 `.pgdata/`에 저장되고 Git에는 올리지 않아요. 팀원은 데이터 넣기 명령을 실행해 같은 내용을 채워요.

한 번에 한 프로그램만 열 수 있어요. 데이터 넣기를 할 때는 켜 둔 웹 서버를 먼저 꺼 주세요. Next.js에서 오류가 나면 AI에게 "`serverExternalPackages`에 `@electric-sql/pglite`가 있는지 확인해 줘"라고 하세요.
