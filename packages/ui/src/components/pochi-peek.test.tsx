import { MotionProvider } from "@pochimail/ui/components/motion-provider";
import { render } from "@testing-library/react";
import { expect, it } from "vitest";
import { PochiPeek } from "./pochi-peek";

// Guards: a decorative Pochi read out by screen readers, or one that moves when Animations is off.
it("is hidden from assistive tech and sits still when Animations is off", () => {
  const { container } = render(
    <MotionProvider animations={false}>
      <PochiPeek pose="reading" lift="raised" bobbing />
    </MotionProvider>,
  );
  const peek = container.querySelector<HTMLElement>('[data-slot="pochi-peek"]');
  if (peek === null) throw new Error("no peek");
  expect(peek.getAttribute("aria-hidden")).toBe("true");
  expect(peek.querySelector('[data-slot="mascot"]')?.getAttribute("data-animated")).toBe("false");
  expect((peek.firstElementChild as HTMLElement).style.transform).toBe("translateY(3px)");
});
