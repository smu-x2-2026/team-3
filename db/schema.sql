-- 장소: 같은 곳이 여러 코스에 나와도 한 번만 저장한다.
CREATE TABLE IF NOT EXISTS places (
  id   integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name text NOT NULL UNIQUE
);

-- 코스: 글 하나가 코스 하나다. 비어 있는 값은 "미확인"이라는 뜻이다.
CREATE TABLE IF NOT EXISTS courses (
  id           text PRIMARY KEY,
  title        text NOT NULL,
  area         text NOT NULL,
  source_url   text NOT NULL UNIQUE,
  source_kind  text NOT NULL,
  traveler     text,
  companions   text,
  published_on date,
  checked_on   date NOT NULL,
  order_basis  text NOT NULL,
  summary      text NOT NULL,
  caution      text
);

-- 방문 순서: 어느 코스에서 몇 번째로 어디를 갔는지. 접근성 내용은 글쓴이가 말한 것만 적는다.
CREATE TABLE IF NOT EXISTS course_stops (
  course_id   text    NOT NULL REFERENCES courses(id),
  position    integer NOT NULL CHECK (position > 0),
  place_id    integer NOT NULL REFERENCES places(id),
  access_note text,
  PRIMARY KEY (course_id, position)
);

-- ── 직접 모은 서울 자료를 담는 칸 ──────────────────────────────
-- 이미 만든 DB에도 안전하게 덧붙도록 모두 "없으면 만들기"로 적는다.

-- 이름이 같아도 지역이 다르면 다른 곳이다. place_key는 "지역|띄어쓰기 뺀 이름"이다.
ALTER TABLE places
  ADD COLUMN IF NOT EXISTS place_key text,
  ADD COLUMN IF NOT EXISTS region    text,
  ADD COLUMN IF NOT EXISTS category  text,
  ADD COLUMN IF NOT EXISTS address   text,
  ADD COLUMN IF NOT EXISTS website   text,
  ADD COLUMN IF NOT EXISTS map_url   text,
  ADD COLUMN IF NOT EXISTS latitude  double precision,
  ADD COLUMN IF NOT EXISTS longitude double precision;
UPDATE places SET place_key = '서울|' || lower(regexp_replace(name, '\s', '', 'g')) WHERE place_key IS NULL;
ALTER TABLE places ALTER COLUMN place_key SET NOT NULL;
ALTER TABLE places DROP CONSTRAINT IF EXISTS places_name_key;
CREATE UNIQUE INDEX IF NOT EXISTS places_place_key_idx ON places (place_key);

-- 원본 DB의 장소 번호. 여러 번호가 한 장소로 합쳐질 수 있다.
CREATE TABLE IF NOT EXISTS place_origins (
  origin_id text PRIMARY KEY,
  place_id  integer NOT NULL REFERENCES places(id)
);

CREATE TABLE IF NOT EXISTS sources (
  id          text PRIMARY KEY,
  title       text,
  kind        text,
  publisher   text,
  url         text NOT NULL,
  source_date text,
  checked_on  date
);

-- 접근성 기록. status는 원본 그대로다: 있음, 없음, 조건부, 소개, 미조사.
CREATE TABLE IF NOT EXISTS observations (
  id          text PRIMARY KEY,
  place_id    integer NOT NULL REFERENCES places(id),
  feature     text NOT NULL,
  status      text NOT NULL,
  detail      text,
  source_id   text NOT NULL REFERENCES sources(id),
  source_date text,
  checked_on  date
);
CREATE INDEX IF NOT EXISTS observations_place_idx ON observations (place_id);

-- 태그와 근거. basis는 태그를 붙인 까닭이다. 이름만 보고 붙인 태그도 있다.
CREATE TABLE IF NOT EXISTS tags (
  id        text PRIMARY KEY,
  dimension text NOT NULL,
  label     text NOT NULL
);
CREATE TABLE IF NOT EXISTS place_tags (
  place_id  integer NOT NULL REFERENCES places(id),
  tag_id    text NOT NULL REFERENCES tags(id),
  basis     text NOT NULL,
  source_id text REFERENCES sources(id),
  note      text,
  PRIMARY KEY (place_id, tag_id)
);
CREATE TABLE IF NOT EXISTS course_tags (
  course_id text NOT NULL REFERENCES courses(id),
  tag_id    text NOT NULL REFERENCES tags(id),
  basis     text NOT NULL,
  source_id text REFERENCES sources(id),
  note      text,
  PRIMARY KEY (course_id, tag_id)
);

-- 한 코스가 첫째 날, 둘째 날처럼 나뉠 수 있어 part를 둔다.
ALTER TABLE course_stops
  ADD COLUMN IF NOT EXISTS part       integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS part_title text;
-- 기본키가 옛날 모양(칸 2개)일 때만 바꾼다.
DO $$
BEGIN
  IF (SELECT cardinality(conkey) FROM pg_constraint
       WHERE conrelid = 'course_stops'::regclass AND contype = 'p') = 2 THEN
    ALTER TABLE course_stops DROP CONSTRAINT course_stops_pkey;
    ALTER TABLE course_stops ADD CONSTRAINT course_stops_pkey PRIMARY KEY (course_id, part, position);
  END IF;
END $$;

-- 어느 장소 이야기인지 원본에 나뉘어 있지 않아 코스에 붙여 둔다.
CREATE TABLE IF NOT EXISTS course_access_notes (
  course_id text    NOT NULL REFERENCES courses(id),
  position  integer NOT NULL,
  field     text    NOT NULL,
  detail    text    NOT NULL,
  PRIMARY KEY (course_id, position)
);

CREATE TABLE IF NOT EXISTS route_segments (
  id             text PRIMARY KEY,
  course_id      text NOT NULL REFERENCES courses(id),
  segment        text NOT NULL,
  distance       double precision,
  unit           text,
  travel_minutes double precision,
  evidence_note  text,
  source_id      text NOT NULL REFERENCES sources(id)
);

CREATE TABLE IF NOT EXISTS stories (
  id              text PRIMARY KEY,
  place_name      text NOT NULL,
  region          text,
  experience_type text,
  summary         text NOT NULL,
  source_id       text NOT NULL REFERENCES sources(id),
  source_date     text,
  checked_on      date
);

-- 화면과 추천은 observations 대신 이 표를 읽는다.
-- 원본의 "없음"은 시설이 없는지 정보가 없는지 알 수 없어 "미확인"으로 보여 준다(팀 결정).
CREATE OR REPLACE VIEW place_access AS
SELECT o.id, o.place_id, o.feature,
       CASE WHEN o.status IN ('없음', '미조사') THEN '미확인' ELSE o.status END AS status,
       NULLIF(o.detail, '공식 상세표의 상태 항목') AS detail,
       o.status AS original_status,
       o.source_id
  FROM observations o;

-- 코스의 장소마다 붙이는 접근성 이름표. 근거 문장이 없으면 "확인됨"이 될 수 없다.
-- "확인됨"은 글에 그렇게 적혀 있다는 뜻이다. method는 누가 붙였는지다.
CREATE TABLE IF NOT EXISTS stop_tags (
  course_id text    NOT NULL,
  part      integer NOT NULL,
  position  integer NOT NULL,
  tag       text    NOT NULL,
  status    text    NOT NULL CHECK (status IN ('확인됨', '미확인')),
  evidence  text,
  caution   text,
  method    text    NOT NULL,
  PRIMARY KEY (course_id, part, position, tag),
  FOREIGN KEY (course_id, part, position) REFERENCES course_stops (course_id, part, position) ON DELETE CASCADE,
  CHECK (status = '미확인' OR evidence IS NOT NULL)
);
