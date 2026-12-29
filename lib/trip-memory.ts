// 고른 조건과 추천 코스를 기억한다. 새로고침하거나 뒤로 가도 사라지지 않는다. 브라우저 탭을 닫으면 지워진다.
import type { PlanChoice, PlanResult } from "./plan.ts";

export const RESULT = 4; // 1~3은 고르는 단계, 4는 추천 코스 화면
export const NO_DISTANCE = "휠체어·도보"; // 이동 거리를 묻지 않는 이동수단
export const EMPTY: PlanChoice = { bars: false, days: 0, transport: "", needs: [], distance: "", interests: [] }; // 아무것도 미리 고르지 않는다

export type Trip = { view: number; choice: PlanChoice; answer: PlanResult | null; active: number };
export const NEW_TRIP: Trip = { view: 1, choice: EMPTY, answer: null, active: 0 };

// 지금 고른 것으로 갈 수 있는 가장 뒤쪽 화면. 덜 고른 단계를 건너뛰지 않게 한다.
export function farthest(choice: PlanChoice): number {
  if (!choice.days || !choice.transport) return 1;
  if (!choice.distance && choice.transport !== NO_DISTANCE) return 2;
  return choice.interests.length ? RESULT : 3;
}

export const viewFor = (view: unknown, choice: PlanChoice): number =>
  Number.isInteger(view) ? Math.min(Math.max(view as number, 1), farthest(choice)) : 1;

const texts = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === "string");

// 저장된 값이 없거나 깨졌으면 처음부터 시작한다.
export function readTrip(saved: string | null): Trip {
  try {
    const old = JSON.parse(saved ?? "null") as Partial<Trip> | null;
    const c = old?.choice;
    if (!c || !Number.isInteger(c.days) || typeof c.bars !== "boolean" || typeof c.transport !== "string" || typeof c.distance !== "string" || !texts(c.needs) || !texts(c.interests)) return NEW_TRIP;
    const answer = Array.isArray(old.answer?.plans) && Array.isArray(old.answer.hints) ? old.answer : null;
    return { view: viewFor(old.view, c), choice: c, answer, active: answer?.plans[old.active ?? 0] ? old.active ?? 0 : 0 };
  } catch {
    return NEW_TRIP;
  }
}
