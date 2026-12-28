import { readFile } from "node:fs/promises";

export type Aliases = Record<string, string>;

// 같은 이름이라도 다른 지역이면 다른 장소라서 지역을 앞에 붙인다. 지금은 서울만 있다.
export const placeKey = (name: string, city = "서울") => `${city}|${name.replace(/\s/g, "").toLowerCase()}`;

export async function readAliases(): Promise<Aliases> {
  return JSON.parse(await readFile(new URL("../data/place-aliases.json", import.meta.url), "utf8"));
}
