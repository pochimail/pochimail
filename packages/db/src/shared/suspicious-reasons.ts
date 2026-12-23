import { SUSPICIOUS_REASONS } from "@pochimail/classification/policies/suspicious-rules";
import type { Row } from "./sql.ts";
import { text } from "./values.ts";

const KNOWN: readonly string[] = Object.values(SUSPICIOUS_REASONS);
const OTHER = "other";

const known = (reason: string) => (KNOWN.includes(reason) ? reason : OTHER);

export const encodeReasons = (reasons: readonly string[]): string =>
  [...new Set(reasons.map(known))].join(",");

const decodeReasons = (stored: string): string[] => [...new Set(stored.split(",").map(known))];

export const suspiciousOf = (row: Row): { reasons: string[]; confidence: number } | undefined =>
  row.suspicious_reason_code === null
    ? undefined
    : {
        reasons: decodeReasons(text(row.suspicious_reason_code)),
        confidence: typeof row.suspicious_confidence === "number" ? row.suspicious_confidence : 0.5,
      };
