import { Button } from "@pochimail/ui/components/button";
import { Switch } from "@pochimail/ui/components/switch";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";

// Guards: brief §6 minimum 32px target; the 18px switch and the 30px buttons keep a 32x32 ::after hit area (no layout shift).
it.each([
  ["switch", <Switch key="s" />],
  [
    "small button",
    <Button key="b" size="sm">
      Undo
    </Button>,
  ],
  ["icon button", <Button key="i" size="icon" aria-label="Close" />],
])("%s has a 32px hit area", (_name, node) => {
  const html = renderToStaticMarkup(node);
  for (const c of ["after:absolute", "after:h-8", "after:min-w-8", "after:w-full"])
    expect(html).toContain(c);
});
