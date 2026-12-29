// 화면과 상관없는 계산만 둔다. 자료는 밖에서 받아 온다.
export type Status = "확인됨" | "주의" | "없음" | "미확인"; // 없음: 출처에 없다고 적힌 곳. 미확인: 적혀 있지 않은 곳
export type Fact = { text: string; url: string; checkedOn: string };
export type NeedInfo = { status: Status; facts: Fact[]; short?: string }; // short: "자세히"에 보일 짧은 설명
export type Stop = { name: string; address: string | null; mapUrl: string; needs: Record<string, NeedInfo> };
export type Trip = {
  id: string;
  courseId: string;
  title: string;
  days: { label: string | null; stops: Stop[] }[];
  styles: string[];
  firsthand: boolean;
  orderBasis: string;
  caution: string | null;
  openUnknown: boolean; // 지금 문을 여는지 모르는 코스
  sourceUrl: string;
  checkedOn: string;
};
export type Need = { id: string; label: string };
export type Choice = { needs: string[]; days: number; interests: string[] };
export type Pick = { trip: Trip; style: string; reason: string };
export type Result = { picks: Pick[]; hints: string[] };

const MAX = 3;
const stopsOf = (t: Trip) => t.days.flatMap((d) => d.stops);
const countStatus = (t: Trip, need: string, status: Status) =>
  stopsOf(t).filter((s) => s.needs[need]?.status === status).length;

// 고른 조건마다 "확인됨"인 장소가 한 곳은 있어야 후보가 된다.
function candidates(trips: Trip[], needs: string[], days: number): Trip[] {
  return trips.filter((t) => t.days.length === days && needs.every((n) => countStatus(t, n, "확인됨") > 0));
}

// 확인된 곳이 많을수록 높고, 주의할 곳이 있으면 깎는다.
export function scoreTrip(trip: Trip, needs: string[]): number {
  if (!needs.length) return 0;
  const total = needs.length * stopsOf(trip).length;
  const sum = (s: Status) => needs.reduce((n, id) => n + countStatus(trip, id, s), 0);
  return (sum("확인됨") - sum("주의")) / total;
}

export function recommend(trips: Trip[], choice: Choice, needList: Need[], styles: string[]): Result {
  const label = (id: string) => needList.find((n) => n.id === id)?.label ?? id;
  const wanted = styles.filter((s) => choice.interests.includes(s));
  const order = [...wanted, ...styles.filter((s) => !wanted.includes(s))];
  const pool = candidates(trips, choice.needs, choice.days).sort(
    (a, b) => Number(a.openUnknown) - Number(b.openUnknown) || scoreTrip(b, choice.needs) - scoreTrip(a, choice.needs) ||
      Number(b.firsthand) - Number(a.firsthand) || a.id.localeCompare(b.id),
  );

  const picks: Pick[] = [];
  const add = (trip: Trip | undefined, style: string) => {
    if (!trip || picks.length >= MAX) return;
    picks.push({ trip, style, reason: reasonFor(trip, style, wanted, choice.needs, label) });
  };
  const free = (t: Trip) => !picks.some((p) => p.trip.courseId === t.courseId);
  // 서로 다른 스타일을 하나씩 먼저 고르고, 남은 자리는 관심사가 맞는 코스부터 채운다.
  for (const style of order) add(pool.find((t) => free(t) && t.styles[0] === style) ??
    pool.find((t) => free(t) && t.styles.includes(style)), style);
  const rest = [...pool].sort((a, b) =>
    Number(b.styles.some((s) => wanted.includes(s))) - Number(a.styles.some((s) => wanted.includes(s))));
  for (const t of rest) if (free(t)) add(t, t.styles.find((s) => wanted.includes(s)) ?? t.styles[0]);

  return { picks, hints: picks.length < MAX ? hintsFor(trips, choice, picks.length, label) : [] };
}

function reasonFor(trip: Trip, style: string, wanted: string[], needs: string[], label: (id: string) => string) {
  const total = stopsOf(trip).length;
  const liked = wanted.includes(style) ? `고른 관심사 '${style}'에 맞아요.` : `'${style}' 코스예요.`;
  if (!needs.length) return liked;
  const found = needs.map((n) => `${label(n)} ${countStatus(trip, n, "확인됨")}곳`).join(", ");
  return `${liked} 장소 ${total}곳 중 ${found}에서 기록을 찾았어요.`;
}

function hintsFor(trips: Trip[], choice: Choice, now: number, label: (id: string) => string): string[] {
  const size = (needs: string[], days: number) =>
    Math.min(MAX, new Set(candidates(trips, needs, days).map((t) => t.courseId)).size);
  const hints = choice.needs
    .map((id) => ({ id, n: size(choice.needs.filter((x) => x !== id), choice.days) }))
    .filter((h) => h.n > now)
    .sort((a, b) => b.n - a.n)
    .map((h) => `조건에서 '${label(h.id)}' 빼기: 코스 ${h.n}개를 볼 수 있어요.`);
  if (choice.days !== 1) {
    const n = size(choice.needs, 1);
    if (n > now) hints.push(`여행 기간을 당일로 바꾸기: 코스 ${n}개를 볼 수 있어요.`);
  }
  return hints;
}
