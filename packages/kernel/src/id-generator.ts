import type { ID_PREFIXES } from "./ids.ts";

type IdPrefix = (typeof ID_PREFIXES)[number];

export interface IdGenerator {
  next(prefix: IdPrefix): string;
}
