# 3조 개발 가이드

이 팀은 **배포하지 않고 내 컴퓨터에서만** 돌려요.

## 우리 팀 기준

| 항목 | 정한 것 |
|---|---|
| 만드는 방식 | Next.js(App Router), TypeScript, Tailwind CSS로 웹을 만든다. **배포하지 않고 내 컴퓨터에서만** 돌린다. |
| DB | DB는 **PostgreSQL**이다. 로컬에서만 쓰므로 설치가 필요 없는 PGlite(`@electric-sql/pglite`)를 쓰고, 데이터 폴더 `.pgdata/`는 `.gitignore`에 넣는다. |
| KEY | `.env.local`에 직접 적기. Git, 보드, 채팅방에 올리지 않기 |
| AI 기능 | 내 컴퓨터에서만 클로드 KEY로 쓴다. 저장한 글 요약을 읽고 조건에 맞는 태그를 단다 |
| 코스 모으는 곳 | 약자 커뮤니티와 약자가 직접 운영하는 블로그. 출처 주소를 꼭 남기기 |
| 이동 거리 | 카카오맵, 네이버맵, 구글 지도 API 중 하나로 계산 (아직 정하지 않음) |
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

- 처음 한 번 준비: `npm.cmd install`
- 데이터 넣기: `npm.cmd run db:seed`
- 저장된 코스 보기: `npm.cmd run db:show`
- 장소 찾아 보기: `npm.cmd run db:show 은평한옥마을`
- 연습용 이름표 붙이기: `npm.cmd run db:tag` (AI를 쓰지 않아 돈이 안 든다. 규칙은 `data/tag-rules.json`)
- 원본 DB에서 서울 자료 다시 뽑기(원본 파일이 있는 사람만): `npm.cmd run db:export "원본 파일 경로"`

서울 자료는 `data/seoul/`에 있다. 원본 DB는 커서 Git에 올리지 않는다. 전화번호와 사람 이름은 빼고 옮겼다. 접근성 기록의 "없음"은 시설이 없는지 정보가 없는지 알 수 없어 화면에 "미확인"으로 보여 준다(팀 결정). 화면과 추천은 `observations` 대신 `place_access`를 읽는다. "수유실 없음"처럼 "없음"으로 끝나는 태그도 추천에 쓰지 않는다.

한 번에 한 프로그램만 열 수 있어요. 데이터 넣기를 할 때는 켜 둔 웹 서버를 먼저 꺼 주세요. Next.js에서 오류가 나면 AI에게 "`serverExternalPackages`에 `@electric-sql/pglite`가 있는지 확인해 줘"라고 하세요.
