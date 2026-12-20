// @vitest-environment node
import { readFileSync } from "node:fs";
import { Button } from "@pochimail/ui/components/button";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";

// Guards: the button scale drifting from the reference: 36 px radius 12, small 30 px radius 10, large 44 px.
it.each([
  ["default", <Button key="d">Review</Button>, ["min-h-9", "rounded-lg"]],
  [
    "sm",
    <Button key="s" size="sm">
      Undo
    </Button>,
    ["min-h-7.5", "rounded-md"],
  ],
  [
    "lg",
    <Button key="l" size="lg">
      Read my mailbox
    </Button>,
    ["min-h-11", "rounded-lg"],
  ],
  ["icon", <Button key="i" size="icon" aria-label="Close" />, ["size-7.5", "rounded-md"]],
])("%s has its reference size", (_name, node, classes) => {
  const html = renderToStaticMarkup(node);
  for (const c of classes) expect(html).toContain(c);
});

// Guards: primary buttons growing back to 44 px outside the large size.
it("primary keeps the default height", () => {
  expect(renderToStaticMarkup(<Button>Review</Button>)).not.toContain("min-h-11");
});

// Guards: a caller's className must override variant classes (cn() last), not be merged inside cva.
it("lets className override variant classes", () => {
  const html = renderToStaticMarkup(<Button className="min-h-16">Review</Button>);
  expect(html).toContain("min-h-16");
  expect(html).not.toContain("min-h-9");
});

// Guards: the composed dialog close (portal-rendered, so checked in source) keeps a 32px target and focus-visible only.
it("dialog close has a 32px target and uses focus-visible", () => {
  const src = readFileSync(new URL("./dialog.stories.tsx", import.meta.url), "utf8");
  const close = src.match(/data-slot="dialog-close"\s+className="([^"]*)"/)?.[1] ?? "";
  expect(close).toContain("size-8");
  expect(close).toContain("focus-visible:ring-2");
  expect(close).not.toMatch(/(^| )focus:/);
});
