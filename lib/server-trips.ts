import "server-only";
import places from "../data/web-places.json";
import type { Place } from "./plan.ts";

// 웹은 DB 대신 이 파일을 읽는다. 자료를 고치면 npm.cmd run places로 다시 만든다.
export const getPlaces = (): Place[] => places as unknown as Place[];
