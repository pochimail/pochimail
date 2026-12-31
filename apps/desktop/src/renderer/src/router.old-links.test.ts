// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { createAppRouter } from "./router.tsx";

const landing = async (url: string) => {
  const router = createAppRouter(
    { getWorkerClient: () => Promise.reject(new Error("unused")) },
    { initialEntries: [url] },
  );
  await router.load();
  const { pathname, search, hash } = router.state.location;
  return {
    path: pathname,
    account: search.account,
    ...(search.move !== undefined && { move: search.move, hash }),
  };
};

describe("old links", () => {
  // Guards: a kept link to the removed Personal or Transactional list landing on a blank or broken screen (ADR 0021).
  it.each(["personal", "transactional"])(
    "sends /type/%s to the Overview, keeping the account",
    async (type) => {
      expect(await landing(`/type/${type}?account=a1&review=waiting`)).toEqual({
        path: "/overview",
        account: "a1",
      });
    },
  );

  // Guards: a kept link to a section page landing nowhere once the page became a panel.
  it("opens /type/newsletter as a panel over Clean up, keeping the account and the hash", async () => {
    expect(await landing("/type/newsletter?account=a1#your-call")).toEqual({
      path: "/cleanup",
      account: "a1",
      move: "newsletter",
      hash: "your-call",
    });
  });
});
