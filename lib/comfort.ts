// 보기·듣기 설정. 이 컴퓨터의 브라우저에만 저장한다.
export type Comfort = { zoom: number; voice: boolean; dark: boolean };

export const ZOOMS = [0.9, 1, 1.15, 1.3, 1.5];
export const BASIC: Comfort = { zoom: 1, voice: false, dark: false };

// 저장된 값이 깨졌거나 모르는 값이면 기본값을 쓴다.
export function readComfort(saved: string | null): Comfort {
  try {
    const old = JSON.parse(saved ?? "{}") as Record<string, unknown> | null;
    return { zoom: ZOOMS.find((z) => z === old?.zoom) ?? 1, voice: old?.voice === true, dark: old?.dark === true };
  } catch {
    return BASIC;
  }
}

export const nextZoom = (zoom: number, step: -1 | 1) => ZOOMS[Math.min(Math.max(ZOOMS.indexOf(zoom) + step, 0), ZOOMS.length - 1)]!;
