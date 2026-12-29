import conditions from "../../../data/conditions.json";
import names from "../../../data/plan-names.json";
import rules from "../../../data/plan-rules.json";
import { makePlans } from "../../../lib/plan.ts";
import { namePlans } from "../../../lib/plan-name.ts";
import { getPlaces } from "../../../lib/server-trips.ts";

const strings = (value: unknown, allowed: string[]) =>
  Array.isArray(value) ? allowed.filter((a) => value.includes(a)) : [];

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const interests = strings(body?.interests, rules.interests.map((i) => i.label));
  if (!Number.isInteger(body?.days) || body.days < 1 || body.days > rules.maxDays || !interests.length ||
    !rules.transports.includes(body.transport) || !rules.distances.some((d) => d.id === body.distance)) {
    return Response.json({ message: "고른 내용을 다시 확인해 주세요." }, { status: 400 });
  }
  const needs = strings(body.needs, conditions.needs.map((n) => n.id));
  const label = (id: string) => conditions.needs.find((n) => n.id === id)?.label ?? id;
  try {
    const places = getPlaces();
    const result = makePlans(places, { bars: body.bars === true, days: body.days, transport: body.transport, distance: body.distance, needs, interests }, rules, label);
    return Response.json({ ...result, plans: namePlans(result.plans, names) });
  } catch (error) {
    console.error(error);
    return Response.json({ message: "코스를 불러오지 못했어요. 잠시 뒤에 다시 눌러 주세요." }, { status: 500 });
  }
}
