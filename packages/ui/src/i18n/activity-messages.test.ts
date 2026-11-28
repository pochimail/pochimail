import { expect, it } from "vitest";
import { activityMessages } from "./activity-messages.ts";

// Guards: an Activity row that shows a code name, or does not say the change may not have happened and where to check.
it("the outcome-unknown copy says it may not have happened, where to look, and names no code", () => {
  for (const text of Object.values(activityMessages).flatMap((locale) =>
    Object.values(locale).map((e) => e.text),
  )) {
    expect(text).not.toMatch(/action\.|outcome_unknown|_/);
  }
  expect(activityMessages.en["activity.unknown.trash"].text).toMatch(/may or may not.*Trash/);
  expect(activityMessages.en["activity.unknown.archive"].text).toMatch(/may or may not.*Archive/);
  expect(activityMessages.en["activity.unknown.label"].text).toMatch(/may or may not.*label/);
});
