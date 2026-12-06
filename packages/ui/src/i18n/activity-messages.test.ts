import { expect, it } from "vitest";
import { activityMessages } from "./activity-messages.ts";

// Guards: an Activity row that shows a code name.
it("the Activity copy names no code", () => {
  for (const text of Object.values(activityMessages).flatMap((locale) =>
    Object.values(locale).map((e) => e.text),
  )) {
    expect(text).not.toMatch(/action\.|outcome_unknown|_/);
  }
});
