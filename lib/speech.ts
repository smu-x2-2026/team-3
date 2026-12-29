// 화면의 내용을 귀로 듣기 좋은 문장으로 바꾼다. 소리 내어 읽는 일은 components/voice.ts가 한다.
import type { Place, PlanDay } from "./plan.ts";
import type { Need } from "./recommend.ts";

export const spokenKm = (km: number) => (km < 0.1 ? "100미터 안" : km < 1 ? `약 ${Math.round(km * 10) * 100}미터` : `약 ${km.toFixed(1)}킬로미터`);
const spoken = (text: string) => text.replace(/\s*○/g, " 있음").replace(/\s*✕/g, " 없음");

export type Listener = { needs: Need[]; chosen: string[]; car: boolean };

// 확인된 시설과, 골랐는데 확인되지 않은 시설을 나눠 알려 준다.
function facilities(place: Place, { needs, chosen, car }: Listener): string[] {
  const names = (list: Need[]) => list.map((n) => n.label).join(", ");
  const status = (n: Need) => place.needs[n.id]?.status ?? "미확인";
  const ok = needs.filter((n) => status(n) === "확인됨");
  const care = needs.filter((n) => status(n) === "주의");
  const none = needs.filter((n) => chosen.includes(n.id) && status(n) === "없음");
  const unsure = needs.filter((n) => chosen.includes(n.id) && status(n) === "미확인");
  return [
    ok.length ? `확인된 시설, ${names(ok)}.` : "확인된 시설이 없어요.",
    ...(care.length ? [`조건 확인이 필요한 시설, ${names(care)}.`] : []),
    ...(none.length ? [`고르신 시설 가운데 없음, ${names(none)}.`] : []),
    ...(unsure.length ? [`고르신 시설 가운데 미확인, ${names(unsure)}.`] : []),
    ...(car ? [`주차장, ${place.parking?.status ?? "미확인"}.`] : []),
  ];
}

export const placeSpeech = (place: Place, order: number, listener: Listener): string[] => [
  `${order}번째, ${place.name}.`, `${place.zone}.`, ...facilities(place, listener),
  ...(place.tips ?? []).slice(0, 2).map((t) => `꿀팁. ${spoken(t.text)}.`),
];

export const planSpeech = (title: string, days: (PlanDay & { index: number })[], listener: Listener): string[] => [
  `${title} 코스.`,
  ...days.flatMap((d) => [
    ...(days.length > 1 || d.index > 0 ? [`${d.index + 1}일차, ${d.zone}.`] : []),
    ...d.places.flatMap((p, i) => [
      `${i + 1}번째, ${p.name}.`, ...facilities(p, listener),
      ...(d.km[i] === undefined ? [] : [`다음 장소까지 직선으로 ${spokenKm(d.km[i])}.`]),
    ]),
  ]),
];
