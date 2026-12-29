// 주차장이 있는지 정한다. 출처 페이지의 "주차여부" 칸을 쓰고, 칸과 소개 글이 다른 곳은 글을 직접 읽고 적은 것(data/parking-notes.json)을 쓴다.
export type Parking = "있음" | "없음"; // 확인하지 못한 곳은 값이 없다. 화면에는 "미확인"으로 나온다.
export type ParkingNote = { id: string; name: string; status: Parking | "미확인"; why: string };

export function parkingStatus(facts: { feature: string; status: string }[], note?: ParkingNote): Parking | undefined {
  const status = note?.status ?? facts.find((f) => f.feature.endsWith("/ 주차여부"))?.status;
  return status === "있음" || status === "없음" ? status : undefined;
}
