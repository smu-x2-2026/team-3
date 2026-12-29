import { Planner } from "../components/planner";
import conditions from "../data/conditions.json";
import rules from "../data/plan-rules.json";

// KEY를 웹을 켤 때마다 새로 읽는다.
export const dynamic = "force-dynamic";

export default function Home() {
  return (
    <Planner
      mapClientId={process.env.NAVER_MAP_CLIENT_ID ?? ""}
      needs={conditions.needs.map(({ id, label }) => ({ id, label }))}
      interests={rules.interests.map((i) => i.label)}
      transports={rules.transports}
      distances={rules.distances}
      kinds={rules.kinds.map((k) => k.label)}
      mealInterest={rules.mealInterest}
      sightOnlyNeeds={rules.sightOnlyNeeds}
      maxDays={rules.maxDays}
      walkKm={rules.walkKm}
    />
  );
}
