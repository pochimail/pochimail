// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { createAppRouter } from "./router.tsx";

const landing = async (url: string) => {
  const router = createAppRouter(
    { getWorkerClient: () => Promise.reject(new Error("unused")) },
    { initialEntries: [url] },
  );
  await router.load();
  return { path: router.state.location.pathname, account: router.state.location.search.account };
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
});
