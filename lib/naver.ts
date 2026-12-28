// 네이버 지도 주소를 만든다. 웹 길찾기는 좌표를 미터 단위(EPSG:3857)로 적는다.
type Point = { name: string; lat: number; lng: number };

const MODES: Record<string, string> = { 대중교통: "transit", 자가용: "car", "휠체어·도보": "walk" };

export function toMeters({ lat, lng }: Pick<Point, "lat" | "lng">): [number, number] {
  const r = 6378137;
  return [(lng * Math.PI / 180) * r, Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) * r];
}

export function naverRoute(from: Point, to: Point, transport: string): string {
  const point = (p: Point) => {
    const [x, y] = toMeters(p);
    return `${x.toFixed(2)},${y.toFixed(2)},${encodeURIComponent(p.name.replaceAll(",", " "))},,`;
  };
  return `https://map.naver.com/p/directions/${point(from)}/${point(to)}/-/${MODES[transport] ?? "transit"}`;
}
