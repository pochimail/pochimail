// Guards: a small file shown as "< 0.1 MB" or "0 kB", or a unit that skips its rounding boundary.
import { t } from "@pochimail/ui/i18n/format.ts";
import { expect, it } from "vitest";
import { sizeLabel } from "./size-label.ts";

it("reads small sizes in kB and switches to MB at 0.1 MB", () => {
  expect(sizeLabel(42_300, t)).toBe("42 kB");
  expect(sizeLabel(300, t)).toBe("1 kB");
  expect(sizeLabel(99_400, t)).toBe("99 kB");
  expect(sizeLabel(100_000, t)).toBe("0.1 MB");
  expect(sizeLabel(0, t)).toBe("0 MB");
  expect(sizeLabel(2_400_000_000, t)).toBe("2.4 GB");
});
