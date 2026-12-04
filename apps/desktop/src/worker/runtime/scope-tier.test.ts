import { expect, it } from "vitest";
import { scopeTierFor } from "./scope-tier.ts";

it("just look asks for the read tier and suggest/autopilot for modify (guards asking for write access nobody chose)", () => {
  expect(scopeTierFor("just-look")).toBe("read");
  expect(scopeTierFor("suggest")).toBe("modify");
  expect(scopeTierFor("autopilot")).toBe("modify");
});
