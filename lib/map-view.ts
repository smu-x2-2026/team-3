// 지도 계산. 세계 지도를 256×256 크기로 편 좌표(웹 메르카토르)를 쓴다. z가 1 커지면 두 배로 확대된다.
export type Point = { x: number; y: number };
export type View = Point & { z: number }; // 화면 가운데에 둘 곳과 확대 정도
export type Size = { w: number; h: number };

export const toWorld = (lng: number, lat: number): Point => {
  const s = Math.sin((lat * Math.PI) / 180);
  return { x: ((lng + 180) / 360) * 256, y: (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 256 };
};

export const toScreen = (p: Point, v: View, size: Size): Point => {
  const k = 2 ** v.z;
  return { x: size.w / 2 + (p.x - v.x) * k, y: size.h / 2 + (p.y - v.y) * k };
};

// 모든 장소가 여백 안에 들어오는 가장 큰 확대. 장소가 하나뿐이어도 maxZ보다 크게 보이지 않는다.
export function fitView(points: Point[], size: Size, pad: Size, minZ: number, maxZ: number): View {
  const xs = points.map((p) => p.x), ys = points.map((p) => p.y);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const k = Math.min(Math.max(size.w - pad.w * 2, 40) / (x1 - x0 || 1e-9), Math.max(size.h - pad.h * 2, 40) / (y1 - y0 || 1e-9));
  return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: Math.min(Math.max(Math.log2(k), minZ), maxZ) };
}

// 화면의 한 점(spot)을 그대로 둔 채 z까지 확대하거나 줄인다.
export function zoomAt(v: View, z: number, spot: Point, size: Size): View {
  const [dx, dy] = [spot.x - size.w / 2, spot.y - size.h / 2];
  const gap = 1 / 2 ** v.z - 1 / 2 ** z;
  return { x: v.x + dx * gap, y: v.y + dy * gap, z };
}

// 화면을 덮는 지도 조각들. 보이는 것만 고른다.
export function tilesIn(v: View, size: Size, tz: number): { x: number; y: number; left: number; top: number; side: number }[] {
  const side = 256 * 2 ** (v.z - tz), count = 2 ** tz, one = 256 / count;
  const [halfW, halfH] = [size.w / 2 / 2 ** v.z, size.h / 2 / 2 ** v.z];
  const list = [];
  for (let y = Math.max(Math.floor((v.y - halfH) / one), 0); y <= Math.min(Math.floor((v.y + halfH) / one), count - 1); y++) {
    for (let x = Math.max(Math.floor((v.x - halfW) / one), 0); x <= Math.min(Math.floor((v.x + halfW) / one), count - 1); x++) {
      const at = toScreen({ x: x * one, y: y * one }, v, size);
      list.push({ x, y, left: at.x, top: at.y, side });
    }
  }
  return list;
}

// 붙어 있는 번호는 서로 살짝 밀어서 모두 읽고 누를 수 있게 한다.
export function spread<T extends Point>(pins: T[], room: number): T[] {
  const list = pins.map((p) => ({ ...p }));
  for (let round = 0; round < 60; round++) {
    let moved = false;
    for (let a = 0; a < list.length; a++) for (let b = a + 1; b < list.length; b++) {
      const p = list[a]!, q = list[b]!;
      const dx = q.x - p.x || 0.1, dy = q.y - p.y || 0.1, gap = Math.hypot(dx, dy), push = (room - gap) / 2;
      if (push <= 0.01) continue;
      moved = true;
      p.x -= (dx / gap) * push; p.y -= (dy / gap) * push;
      q.x += (dx / gap) * push; q.y += (dy / gap) * push;
    }
    if (!moved) break;
  }
  return list;
}
