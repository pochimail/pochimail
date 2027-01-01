import { z } from "zod";

// Built once: a schema made for every value costs more than reading the row.
const textSchema = z.string();
const numSchema = z.number();
export const text = (v: unknown) => textSchema.parse(v);
export const num = (v: unknown) => numSchema.parse(v);
export const flag = (v: unknown) => v === 1;
export const json = (v: unknown) => JSON.parse(String(v)) as unknown;
export const orUndefined = <K extends string>(key: K, value: unknown) =>
  value === null || value === undefined ? {} : { [key]: value };
export const countRow = z.object({ value: z.number() });
export const placeholderAddress = (hash: string) =>
  `${hash === "" ? "unknown" : hash.slice(0, 32)}@sender.invalid`;
