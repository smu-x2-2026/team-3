// 출처 페이지에 "없음"이라고 분명히 적힌 시설을 고른다. 적히지 않았거나(미조사) 설명과 어긋나면 "없음"이라고 하지 않는다.
type Need = { id: string; feature: string };
type Fact = { feature: string; status: string; detail: string };

export const missingNeeds = (facts: Fact[], needs: Need[]): string[] => needs.filter((n) => {
  const rows = facts.filter((f) => new RegExp(n.feature).test(f.feature));
  return rows.length > 0 && rows.every((f) => f.status === "없음" && !f.detail);
}).map((n) => n.id);
