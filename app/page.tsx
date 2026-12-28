import { Planner } from "../components/planner";
import conditions from "../data/conditions.json";
import rules from "../data/plan-rules.json";

export default function Home() {
  return (
    <Planner
      needs={conditions.needs.map(({ id, label }) => ({ id, label }))}
      interests={rules.interests.map((i) => i.label)}
      transports={rules.transports}
      distances={rules.distances}
      maxDays={rules.maxDays}
      walkKm={rules.walkKm}
    />
  );
}
