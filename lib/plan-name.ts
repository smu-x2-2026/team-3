// 코스에 든 장소를 보고 "종로 궁궐과 공원을 둘러보는"처럼 코스 이름 앞에 붙일 말을 짓는다. 낱말은 data/plan-names.json에 있다.
import type { Place, Plan } from "./plan.ts";

type Word = { word: string; match: string };
export type NameRules = {
  minLength: number;
  maxLength: number;
  sights: Word[];
  sightsByInterest: { word: string; interest: string }[];
  menus: Word[];
};
type Found = { word: string; zones: string[] };

const EMPTY = "아직 장소가 없는";

// 앞말에 받침이 있으면 첫째, 없으면 둘째 조사를 붙인다.
function join(word: string, [closed, open]: [string, string]): string {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  return word + (code >= 0 && code <= 11171 && code % 28 === 0 ? open : closed);
}
const and = (word: string) => join(word, ["과", "와"]);
const object = (word: string) => join(word, ["을", "를"]);
const shortZone = (zone: string) => (zone.length > 2 ? zone.replace(/구$/, "") : zone);

// 장소마다 맞는 낱말을 하나씩 찾고, 낱말이 나온 지역을 모은다. 결과는 낱말 목록의 순서를 따른다.
function find(places: Place[], words: { word: string; fits: (p: Place) => boolean }[]): Found[] {
  const zones = new Map<string, Set<string>>();
  for (const p of places) {
    const word = words.find((w) => w.fits(p))?.word;
    if (word) zones.set(word, (zones.get(word) ?? new Set()).add(shortZone(p.zone)));
  }
  return words.flatMap(({ word }) => (zones.has(word) ? [{ word, zones: [...zones.get(word)!] }] : []));
}

const byName = ({ word, match }: Word) => ({ word, fits: (p: Place) => new RegExp(match).test(p.name) });

// "둘러보는"과 "만나는"처럼 끝말만 다른 이름을 같은 이름으로 보려고 끝말을 뗀다.
const wordsOf = (title: string) => title.replace(/ (들러|보고|둘러보고|둘러보는|만나는|맛보는)(?= |$)/g, "");

// 쓸 수 있는 이름을 좋은 순서대로 적는다. 지역은 이름에 나온 곳이 모두 그 지역에 있을 때만 붙인다.
function candidates(plan: Plan, places: Place[], rules: NameRules): string[] {
  const foods = places.filter((p) => p.kind === "식당");
  const cafes = places.filter((p) => p.kind === "카페");
  const others = places.filter((p) => p.kind !== "식당" && p.kind !== "카페");
  // 장소 이름으로 특징을 알 수 없으면, 고른 테마 중 그 장소에 맞는 것을 쓴다.
  const themes = rules.sightsByInterest.filter((t) => plan.interests.includes(t.interest));
  const sights = find(others, [...rules.sights.map(byName), ...themes.map(({ word, interest }) => ({ word, fits: (p: Place) => p.interests.includes(interest) }))]);
  const menus = find(foods, rules.menus.map(byName));
  const zonesOf = (list: Place[]) => [...new Set(list.map((p) => shortZone(p.zone)))];
  const only = (...zones: string[][]) => { const all = new Set(zones.flat()); return all.size === 1 ? [...all][0]! : null; };

  const list: string[] = [];
  const add = (...texts: string[]) => list.push(...texts);
  // 지역을 붙인 이름을 먼저 적고, 길어서 못 쓸 때를 위해 지역을 뺀 이름도 적는다.
  const addWithZone = (zone: string | null, ...texts: string[]) => add(...(zone ? [`${zone} ${texts[0]}`] : []), ...texts);

  const [main, ...rest] = sights;
  if (main) {
    const pair = (s: Found) => addWithZone(only(main.zones, s.zones),
      `${and(main.word)} ${object(s.word)} 둘러보는`, `${and(main.word)} ${object(s.word)} 만나는`);
    const pairs = rest.filter((s) => !s.word.includes(main.word) && !main.word.includes(s.word));
    const isTheme = (s: Found) => rules.sightsByInterest.some((t) => t.word === s.word);
    pairs.filter((s) => !isTheme(s)).forEach(pair);
    for (const m of menus) addWithZone(only(main.zones, m.zones), `${main.word} 들러 ${m.word} 맛보는`, `${main.word} 둘러보고 ${m.word} 맛보는`);
    pairs.filter(isTheme).forEach(pair);
    if (main.zones.length > 1) add(`${and(main.zones[0]!)} ${main.zones[1]} ${object(main.word)} 만나는`);
    if (cafes.length) addWithZone(only(main.zones, zonesOf(cafes)), `${main.word} 보고 카페에서 쉬는`);
    if (foods.length) addWithZone(only(main.zones, zonesOf(foods)), `${main.word} 들러 식사하는`, `${main.word} 둘러보고 식사하는`);
    const zone = only(main.zones);
    if (zone) add(`${zone}에서 ${object(main.word)} 둘러보는`, `${zone}에서 ${object(main.word)} 만나는`);
  } else {
    const [a, b] = menus;
    if (a && b) addWithZone(only(a.zones, b.zones), `${and(a.word)} ${object(b.word)} 맛보는`);
    if (a && only(a.zones)) add(`${only(a.zones)}에서 ${object(a.word)} 맛보는`);
    const zone = only(zonesOf(places));
    if (foods.length && cafes.length) addWithZone(zone, "식당과 카페를 즐기는");
    if (zone && foods.length + cafes.length) add(`${zone}에서 ${foods.length ? "식사를" : "카페를"} 즐기는`);
  }
  for (const p of others) add(`${object(p.name)} 둘러보는`, `${object(p.name)} 만나는`);
  const [z1, z2] = zonesOf(places);
  if (z2) add(`${and(z1!)} ${object(z2)} 둘러보는`);
  for (const zone of zonesOf(places)) add(`${zone} 곳곳을 둘러보는`);
  if (main) add(`${object(main.word)} 천천히 둘러보는`);
  add("서울 곳곳을 둘러보는");
  return list;
}

// 길이가 맞고 다른 코스와 겹치지 않는 첫 이름을 고른다. others는 이미 이름을 지은 다른 코스들이다.
export function namePlan(plan: Plan, others: Plan[], rules: NameRules): Plan {
  const places = plan.days.flatMap((d) => d.places);
  if (!places.length) return { ...plan, title: EMPTY };
  const fit = candidates(plan, places, rules).filter((t) => t.length >= rules.minLength && t.length <= rules.maxLength);
  const titles = others.map((p) => p.title);
  const keys = titles.map(wordsOf);
  const best = fit.find((t) => !keys.includes(wordsOf(t))) ?? fit.find((t) => !titles.includes(t)) ?? fit[0]!;
  return { ...plan, title: best };
}

export const namePlans = (plans: Plan[], rules: NameRules): Plan[] =>
  plans.reduce<Plan[]>((done, plan) => [...done, namePlan(plan, done, rules)], []);
