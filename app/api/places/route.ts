import rules from "../../../data/plan-rules.json";
import { searchPlaces } from "../../../lib/edit-plan.ts";
import { getPlaces, NoDataError } from "../../../lib/server-trips.ts";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const near = params.getAll("near").slice(0, 30).map((text) => text.split(",").map(Number))
    .filter((p) => p.length === 2 && p.every(Number.isFinite)).map(([lat, lng]) => ({ lat: lat!, lng: lng! }));
  const kind = rules.kinds.find((k) => k.label === params.get("kind"))?.label;
  const query = (params.get("q") ?? "").slice(0, 50);
  try {
    return Response.json(searchPlaces(await getPlaces(), { query, kind, near, bars: params.get("bars") === "1" }, rules.kinds));
  } catch (error) {
    if (!(error instanceof NoDataError)) console.error(error);
    return Response.json({ message: "장소를 불러오지 못했어요." }, { status: 500 });
  }
}
